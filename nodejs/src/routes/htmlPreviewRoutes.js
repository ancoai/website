/**
 * HTML Preview Routes
 * Allow users to preview AI-generated HTML with 30-minute expiry
 */
import express from 'express';
import authGuard from '../middleware/authGuard.js';
import crypto from 'crypto';

const router = express.Router();

// Store HTML previews in memory with expiry (30 minutes)
const htmlPreviews = new Map();

/**
 * POST /api/html-preview/create
 * Create a temporary HTML preview
 */
router.post('/create', authGuard, (req, res) => {
    try {
        const { html_content, title } = req.body;

        if (!html_content) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'html_content is required'
            });
        }

        // Generate random token
        const token = crypto.randomBytes(32).toString('hex');

        // Store with expiry (30 minutes)
        const expiresAt = Date.now() + 30 * 60 * 1000;

        htmlPreviews.set(token, {
            html: html_content,
            title: title || 'HTML Preview',
            userId: req.session.userId,
            createdAt: Date.now(),
            expiresAt: expiresAt
        });

        // Clean up expired previews
        cleanupExpiredPreviews();

        res.json({
            success: true,
            token: token,
            preview_url: `/html-preview/${token}`,
            expires_at: new Date(expiresAt).toISOString(),
            expires_in_seconds: 1800
        });

    } catch (error) {
        console.error('Create HTML preview error:', error);
        res.status(500).json({
            error: 'Failed to create preview',
            message: error.message
        });
    }
});

/**
 * GET /api/html-preview/:token/content
 * Get HTML content by token
 */
router.get('/:token/content', (req, res) => {
    try {
        const token = req.params.token;

        // Validate token
        const previewData = htmlPreviews.get(token);

        if (!previewData) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Preview not found or expired'
            });
        }

        if (Date.now() > previewData.expiresAt) {
            htmlPreviews.delete(token);
            return res.status(410).json({
                error: 'Expired',
                message: 'Preview has expired. Please generate a new one.'
            });
        }

        res.json({
            success: true,
            html: previewData.html,
            title: previewData.title,
            expires_at: new Date(previewData.expiresAt).toISOString()
        });

    } catch (error) {
        console.error('Get HTML preview error:', error);
        res.status(500).json({
            error: 'Failed to get preview',
            message: error.message
        });
    }
});

/**
 * DELETE /api/html-preview/:token
 * Delete a preview (owner only)
 */
router.delete('/:token', authGuard, (req, res) => {
    try {
        const token = req.params.token;
        const previewData = htmlPreviews.get(token);

        if (!previewData) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Preview not found'
            });
        }

        // Check ownership
        if (previewData.userId !== req.session.userId) {
            return res.status(403).json({
                error: 'Forbidden',
                message: 'You do not own this preview'
            });
        }

        htmlPreviews.delete(token);

        res.json({
            success: true,
            message: 'Preview deleted'
        });

    } catch (error) {
        console.error('Delete HTML preview error:', error);
        res.status(500).json({
            error: 'Failed to delete preview',
            message: error.message
        });
    }
});

/**
 * Clean up expired previews
 */
function cleanupExpiredPreviews() {
    const now = Date.now();
    for (const [token, data] of htmlPreviews.entries()) {
        if (now > data.expiresAt) {
            htmlPreviews.delete(token);
        }
    }
}

// Run cleanup every 5 minutes
setInterval(cleanupExpiredPreviews, 5 * 60 * 1000);

export default router;
