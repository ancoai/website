/**
 * Token Usage Routes
 * View token consumption with temporary preview tokens
 */
import express from 'express';
import authGuard from '../middleware/authGuard.js';
import adminGuard from '../middleware/adminGuard.js';
import db from '../db/client.js';
import crypto from 'crypto';

const router = express.Router();

// Store temporary preview tokens (in-memory, expires after 30 min)
const previewTokens = new Map();

/**
 * GET /api/token-usage/my-usage
 * Get current user's token usage
 */
router.get('/my-usage', authGuard, (req, res) => {
    try {
        const userId = req.session.userId;

        // Get current balance
        const ledger = db.prepare('SELECT token_balance, updated_at FROM usage_ledger WHERE user_id = ?').get(userId);

        // Get recent usage history (last 30 days)
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

        const usageHistory = db.prepare(`
            SELECT
                date(created_at) as date,
                SUM(tokens_batch) as total_tokens,
                COUNT(*) as billing_count
            FROM billing_logs
            WHERE user_id = ? AND created_at >= ?
            GROUP BY date(created_at)
            ORDER BY date DESC
        `).all(userId, thirtyDaysAgo);

        // Get total tokens consumed
        const totalConsumed = db.prepare(`
            SELECT COALESCE(SUM(tokens_batch), 0) as total
            FROM billing_logs
            WHERE user_id = ? AND success = 1
        `).get(userId);

        res.json({
            success: true,
            current_balance: ledger?.token_balance || 0,
            last_updated: ledger?.updated_at || null,
            total_consumed: totalConsumed.total,
            history: usageHistory
        });

    } catch (error) {
        console.error('Get token usage error:', error);
        res.status(500).json({
            error: 'Failed to fetch token usage',
            message: error.message
        });
    }
});

/**
 * POST /api/token-usage/generate-preview-token
 * Generate a temporary preview token (30 min validity)
 */
router.post('/generate-preview-token', authGuard, (req, res) => {
    try {
        const userId = req.session.userId;

        // Generate random token
        const token = crypto.randomBytes(32).toString('hex');

        // Store with expiry (30 minutes)
        const expiresAt = Date.now() + 30 * 60 * 1000;

        previewTokens.set(token, {
            userId: userId,
            expiresAt: expiresAt
        });

        // Clean up expired tokens
        cleanupExpiredTokens();

        res.json({
            success: true,
            token: token,
            preview_url: `/token-usage-preview?token=${token}`,
            expires_in_seconds: 1800
        });

    } catch (error) {
        console.error('Generate preview token error:', error);
        res.status(500).json({
            error: 'Failed to generate preview token',
            message: error.message
        });
    }
});

/**
 * GET /api/token-usage/preview/:token
 * Get usage data using preview token
 */
router.get('/preview/:token', (req, res) => {
    try {
        const token = req.params.token;

        // Validate token
        const tokenData = previewTokens.get(token);

        if (!tokenData) {
            return res.status(401).json({
                error: 'Invalid Token',
                message: 'Preview token not found or expired'
            });
        }

        if (Date.now() > tokenData.expiresAt) {
            previewTokens.delete(token);
            return res.status(401).json({
                error: 'Token Expired',
                message: 'Preview token has expired'
            });
        }

        const userId = tokenData.userId;

        // Get usage data
        const ledger = db.prepare('SELECT token_balance, updated_at FROM usage_ledger WHERE user_id = ?').get(userId);

        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

        const usageHistory = db.prepare(`
            SELECT
                date(created_at) as date,
                SUM(tokens_batch) as total_tokens,
                COUNT(*) as billing_count
            FROM billing_logs
            WHERE user_id = ? AND created_at >= ?
            GROUP BY date(created_at)
            ORDER BY date DESC
        `).all(userId, thirtyDaysAgo);

        const totalConsumed = db.prepare(`
            SELECT COALESCE(SUM(tokens_batch), 0) as total
            FROM billing_logs
            WHERE user_id = ? AND success = 1
        `).get(userId);

        // Get user info (email only, no sensitive data)
        const user = db.prepare('SELECT email FROM users WHERE id = ?').get(userId);

        res.json({
            success: true,
            user_email: user?.email || 'Unknown',
            current_balance: ledger?.token_balance || 0,
            last_updated: ledger?.updated_at || null,
            total_consumed: totalConsumed.total,
            history: usageHistory,
            token_expires_at: new Date(tokenData.expiresAt).toISOString()
        });

    } catch (error) {
        console.error('Preview token usage error:', error);
        res.status(500).json({
            error: 'Failed to fetch usage',
            message: error.message
        });
    }
});

/**
 * GET /api/token-usage/admin/all-users
 * Admin: Get all users' token usage
 */
router.get('/admin/all-users', adminGuard, (req, res) => {
    try {
        const users = db.prepare(`
            SELECT
                u.id,
                u.email,
                u.is_blocked,
                ul.token_balance,
                ul.updated_at,
                (
                    SELECT COALESCE(SUM(tokens_batch), 0)
                    FROM billing_logs
                    WHERE user_id = u.id AND success = 1
                ) as total_consumed
            FROM users u
            LEFT JOIN usage_ledger ul ON u.id = ul.user_id
            WHERE u.is_admin = 0
            ORDER BY ul.token_balance DESC
        `).all();

        res.json({
            success: true,
            users: users
        });

    } catch (error) {
        console.error('Get all users usage error:', error);
        res.status(500).json({
            error: 'Failed to fetch users usage',
            message: error.message
        });
    }
});

/**
 * Clean up expired preview tokens
 */
function cleanupExpiredTokens() {
    const now = Date.now();
    for (const [token, data] of previewTokens.entries()) {
        if (now > data.expiresAt) {
            previewTokens.delete(token);
        }
    }
}

// Run cleanup every 5 minutes
setInterval(cleanupExpiredTokens, 5 * 60 * 1000);

export default router;
