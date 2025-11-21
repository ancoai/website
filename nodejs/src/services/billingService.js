/**
 * Billing Service - Dual-Ledger System
 * Manages internal token tracking and Aurora platform billing
 */
import db from '../db/client.js';
import configService from './configService.js';
import auroraClient from './auroraClient.js';

class BillingService {
    /**
     * Initialize or get usage ledger for user
     */
    initializeLedger(userId) {
        const existing = db.prepare('SELECT * FROM usage_ledger WHERE user_id = ?').get(userId);
        if (existing) {
            return existing;
        }

        db.prepare(`
            INSERT INTO usage_ledger (user_id, token_balance, updated_at)
            VALUES (?, 0, CURRENT_TIMESTAMP)
        `).run(userId);

        return db.prepare('SELECT * FROM usage_ledger WHERE user_id = ?').get(userId);
    }

    /**
     * Get current token balance for user
     */
    getBalance(userId) {
        const ledger = this.initializeLedger(userId);
        return ledger.token_balance;
    }

    /**
     * Add tokens to user's internal ledger
     */
    addTokens(userId, tokens) {
        const stmt = db.prepare(`
            UPDATE usage_ledger
            SET token_balance = token_balance + ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
        `);
        stmt.run(tokens, userId);
    }

    /**
     * Deduct tokens from user's internal ledger
     */
    deductTokens(userId, tokens) {
        const stmt = db.prepare(`
            UPDATE usage_ledger
            SET token_balance = token_balance - ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE user_id = ?
        `);
        stmt.run(tokens, userId);
    }

    /**
     * Record a billing log entry
     */
    logBilling(userId, tokensBatch, threshold, requestData, responseCode, responseBody, success) {
        const stmt = db.prepare(`
            INSERT INTO billing_logs (
                user_id, tokens_batch, threshold,
                aurora_request_json, aurora_response_code,
                aurora_response_body, success
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `);

        stmt.run(
            userId,
            tokensBatch,
            threshold,
            JSON.stringify(requestData),
            responseCode,
            JSON.stringify(responseBody),
            success ? 1 : 0
        );
    }

    /**
     * Block user from making further requests
     */
    blockUser(userId) {
        db.prepare('UPDATE users SET is_blocked = 1 WHERE id = ?').run(userId);
    }

    /**
     * Check if user is blocked
     */
    isUserBlocked(userId) {
        const user = db.prepare('SELECT is_blocked FROM users WHERE id = ?').get(userId);
        return user ? user.is_blocked === 1 : false;
    }

    /**
     * Process billing for a conversation
     * This is the core dual-ledger logic
     */
    async processBilling(userId, tokens, metadata = {}) {
        // Check if user is admin
        const user = db.prepare('SELECT is_admin FROM users WHERE id = ?').get(userId);

        if (user && user.is_admin) {
            // Still log token usage for admin, but don't deduct
            console.log(`[Billing] Admin user ${userId}: Logging ${tokens} tokens (no deduction)`);

            // Log to billing_logs for statistics tracking (using existing schema)
            db.prepare(`
                INSERT INTO billing_logs (
                    user_id,
                    tokens_batch,
                    threshold,
                    aurora_request_json,
                    aurora_response_code,
                    aurora_response_body,
                    success,
                    created_at
                )
                VALUES (?, ?, 0, ?, NULL, NULL, 1, datetime('now'))
            `).run(userId, tokens, JSON.stringify(metadata));

            return { success: true, skipped: true, reason: 'admin_user', tokens_logged: tokens };
        }

        // Check if user is already blocked
        if (this.isUserBlocked(userId)) {
            console.log(`[Billing] User ${userId} is blocked`);
            return { success: false, blocked: true };
        }

        // Get billing configuration
        const billingConfig = configService.getBillingConfig();
        const threshold = billingConfig.thresholdTokens || 10000;
        const deductionUnit = billingConfig.auroraDeductionUnit || 10;

        // Step 1: Add tokens to internal ledger
        this.addTokens(userId, tokens);
        const currentBalance = this.getBalance(userId);

        console.log(`[Billing] User ${userId}: Added ${tokens} tokens, balance now ${currentBalance}`);

        // Step 2: Check if we need to trigger Aurora billing
        if (currentBalance < threshold) {
            console.log(`[Billing] User ${userId}: Balance ${currentBalance} below threshold ${threshold}, no Aurora billing needed`);
            return { success: true, balance: currentBalance, threshold: threshold };
        }

        // Step 3: Calculate how many batches to bill
        const batches = Math.floor(currentBalance / threshold);
        console.log(`[Billing] User ${userId}: Triggering ${batches} Aurora billing batch(es)`);

        let successfulBatches = 0;
        let lastError = null;

        // Step 4: Call Aurora /api/service for each batch
        for (let i = 0; i < batches; i++) {
            try {
                // Get valid access token
                const accessToken = await auroraClient.getValidAccessToken(userId);

                // Prepare request payload
                const payload = {
                    tokens: threshold,
                    deduction_unit: deductionUnit,
                    model: metadata.model || 'unknown',
                    conversation_id: metadata.conversation_id || null,
                    timestamp: new Date().toISOString(),
                    ...metadata
                };

                // Call Aurora /api/service
                const response = await auroraClient.callServiceAPI(accessToken, payload);

                // Log the billing attempt
                this.logBilling(
                    userId,
                    threshold,
                    threshold,
                    payload,
                    response.status,
                    response.body,
                    response.ok
                );

                if (response.ok) {
                    successfulBatches++;
                    console.log(`[Billing] User ${userId}: Batch ${i + 1}/${batches} successful`);
                } else if (response.status === 402) {
                    // Insufficient points - block user
                    console.error(`[Billing] User ${userId}: Insufficient points, blocking user`);
                    this.blockUser(userId);
                    lastError = { code: 'insufficient_points', status: 402, body: response.body };
                    break;
                } else {
                    // Other error
                    console.error(`[Billing] User ${userId}: Batch ${i + 1} failed with status ${response.status}`);
                    lastError = { code: 'billing_failed', status: response.status, body: response.body };
                    break;
                }
            } catch (error) {
                console.error(`[Billing] User ${userId}: Batch ${i + 1} error:`, error);
                lastError = { code: 'billing_error', message: error.message };
                break;
            }
        }

        // Step 5: Deduct successfully billed tokens from ledger
        if (successfulBatches > 0) {
            const tokensToDeduct = successfulBatches * threshold;
            this.deductTokens(userId, tokensToDeduct);
            console.log(`[Billing] User ${userId}: Deducted ${tokensToDeduct} tokens (${successfulBatches} batches)`);
        }

        const finalBalance = this.getBalance(userId);

        return {
            success: successfulBatches === batches,
            batches: batches,
            successfulBatches: successfulBatches,
            balance: finalBalance,
            threshold: threshold,
            error: lastError
        };
    }

    /**
     * Get billing logs for user
     */
    getBillingLogs(userId, limit = 50) {
        const stmt = db.prepare(`
            SELECT * FROM billing_logs
            WHERE user_id = ?
            ORDER BY created_at DESC
            LIMIT ?
        `);
        return stmt.all(userId, limit);
    }

    /**
     * Get all billing logs (admin only)
     */
    getAllBillingLogs(limit = 100, offset = 0) {
        const stmt = db.prepare(`
            SELECT bl.*, u.email
            FROM billing_logs bl
            JOIN users u ON bl.user_id = u.id
            ORDER BY bl.created_at DESC
            LIMIT ? OFFSET ?
        `);
        return stmt.all(limit, offset);
    }

    /**
     * Get usage statistics for user
     */
    getUserUsageStats(userId) {
        const ledger = this.initializeLedger(userId);

        const totalBilledStmt = db.prepare(`
            SELECT SUM(tokens_batch) as total
            FROM billing_logs
            WHERE user_id = ? AND success = 1
        `);
        const totalBilledResult = totalBilledStmt.get(userId);

        const totalConversationsStmt = db.prepare(`
            SELECT COUNT(*) as count
            FROM conversations
            WHERE user_id = ?
        `);
        const totalConversationsResult = totalConversationsStmt.get(userId);

        const totalMessagesStmt = db.prepare(`
            SELECT COUNT(*) as count
            FROM messages m
            JOIN conversations c ON m.conversation_id = c.id
            WHERE c.user_id = ?
        `);
        const totalMessagesResult = totalMessagesStmt.get(userId);

        return {
            currentBalance: ledger.token_balance,
            totalBilledTokens: totalBilledResult.total || 0,
            totalConversations: totalConversationsResult.count || 0,
            totalMessages: totalMessagesResult.count || 0,
            lastUpdated: ledger.updated_at
        };
    }
}

export default new BillingService();
