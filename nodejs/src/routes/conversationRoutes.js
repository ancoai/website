/**
 * Conversation Routes
 * Manage conversations and message history
 */
import express from 'express';
import authGuard from '../middleware/authGuard.js';
import conversationService from '../services/conversationService.js';

const router = express.Router();

/**
 * GET /api/conversations
 * Get all conversations for current user
 */
router.get('/', authGuard, (req, res) => {
    try {
        const userId = req.session.userId;
        const limit = parseInt(req.query.limit || '50', 10);
        const offset = parseInt(req.query.offset || '0', 10);

        const conversations = conversationService.getAllForUser(userId, limit, offset);

        res.json({
            conversations: conversations
        });
    } catch (error) {
        console.error('Get conversations error:', error);
        res.status(500).json({
            error: 'Failed to fetch conversations',
            message: error.message
        });
    }
});

/**
 * POST /api/conversations
 * Create a new conversation
 */
router.post('/', authGuard, (req, res) => {
    try {
        const userId = req.session.userId;
        const { title, model } = req.body;

        const conversation = conversationService.create(
            userId,
            title || 'New Conversation',
            model || null
        );

        res.json(conversation);
    } catch (error) {
        console.error('Create conversation error:', error);
        res.status(500).json({
            error: 'Failed to create conversation',
            message: error.message
        });
    }
});

/**
 * GET /api/conversations/:id
 * Get conversation with all messages
 */
router.get('/:id', authGuard, (req, res) => {
    try {
        const userId = req.session.userId;
        const conversationId = req.params.id;

        const conversation = conversationService.getByIdForUser(conversationId, userId);

        if (!conversation) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Conversation not found or access denied'
            });
        }

        const messages = conversationService.getMessages(conversationId);

        res.json({
            ...conversation,
            messages: messages
        });
    } catch (error) {
        console.error('Get conversation error:', error);
        res.status(500).json({
            error: 'Failed to fetch conversation',
            message: error.message
        });
    }
});

/**
 * DELETE /api/conversations/:id
 * Delete a conversation
 */
router.delete('/:id', authGuard, (req, res) => {
    try {
        const userId = req.session.userId;
        const conversationId = req.params.id;

        const deleted = conversationService.deleteForUser(conversationId, userId);

        if (!deleted) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Conversation not found or access denied'
            });
        }

        res.json({ success: true });
    } catch (error) {
        console.error('Delete conversation error:', error);
        res.status(500).json({
            error: 'Failed to delete conversation',
            message: error.message
        });
    }
});

/**
 * PUT /api/conversations/:id
 * Update conversation (e.g., title)
 */
router.put('/:id', authGuard, (req, res) => {
    try {
        const userId = req.session.userId;
        const conversationId = req.params.id;

        const conversation = conversationService.getByIdForUser(conversationId, userId);

        if (!conversation) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Conversation not found or access denied'
            });
        }

        const { title, model } = req.body;
        const updates = {};

        if (title !== undefined) updates.title = title;
        if (model !== undefined) updates.model = model;

        const updated = conversationService.update(conversationId, updates);

        res.json(updated);
    } catch (error) {
        console.error('Update conversation error:', error);
        res.status(500).json({
            error: 'Failed to update conversation',
            message: error.message
        });
    }
});

export default router;
