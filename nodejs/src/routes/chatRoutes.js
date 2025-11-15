/**
 * Chat Routes
 * Handle AI chat completions with streaming
 */
import express from 'express';
import authGuard from '../middleware/authGuard.js';
import { streamLimiter } from '../middleware/rateLimit.js';
import conversationService from '../services/conversationService.js';
import newapiClient from '../services/newapiClient.js';
import billingService from '../services/billingService.js';
import configService from '../services/configService.js';
import agentPipeline from '../services/agentPipeline.js';

const router = express.Router();

/**
 * POST /api/chat/stream
 * Stream chat completion
 */
router.post('/stream', authGuard, streamLimiter, async (req, res) => {
    try {
        const userId = req.session.userId;
        const { conversation_id, model, message, enable_search } = req.body;

        // Validate request
        if (!conversation_id || !model || !message) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'conversation_id, model, and message are required'
            });
        }

        // Check if user is blocked
        if (billingService.isUserBlocked(userId)) {
            return res.status(402).json({
                error: 'Payment Required',
                message: 'Your account has insufficient points. Please top up in Aurora platform.'
            });
        }

        // Verify conversation ownership
        const conversation = conversationService.getByIdForUser(conversation_id, userId);
        if (!conversation) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'Conversation not found or access denied'
            });
        }

        // Check newapi configuration
        if (!configService.isNewapiConfigured()) {
            return res.status(503).json({
                error: 'Service Unavailable',
                message: 'AI service is not configured'
            });
        }

        // Build user message content
        let userContent;
        if (message.images && message.images.length > 0) {
            // Multi-modal message
            userContent = [
                { type: 'text', text: message.text || '' }
            ];

            for (const imageData of message.images) {
                userContent.push({
                    type: 'image_url',
                    image_url: { url: imageData }
                });
            }
        } else {
            // Text-only message
            userContent = message.text;
        }

        // Save user message
        conversationService.addMessage(conversation_id, 'user', {
            text: message.text || '',
            images: message.images || []
        });

        // Check if model is "agent" - use Agent Pipeline
        if (model === 'agent') {
            await handleAgentRequest(req, res, userId, conversation_id, message, enable_search);
            return;
        }

        // Regular model handling (original logic)
        await handleRegularModel(req, res, userId, conversation_id, model, userContent, message);

    } catch (error) {
        console.error('Chat stream error:', error);

        if (!res.headersSent) {
            res.status(500).json({
                error: 'Chat failed',
                message: error.message
            });
        } else {
            // If headers already sent, send error as SSE
            res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
            res.end();
        }
    }
});

/**
 * Handle Agent model request
 */
async function handleAgentRequest(req, res, userId, conversationId, message, enableSearch) {
    // Check if Agent is configured
    if (!configService.isAgentConfigured()) {
        return res.status(503).json({
            error: 'Service Unavailable',
            message: 'Agent is not configured. Please configure in admin panel.'
        });
    }

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // Get conversation history
    const conversationHistory = conversationService.getConversationContext(conversationId);

    try {
        // Execute Agent Pipeline with streaming callback
        const result = await agentPipeline.execute(
            userId,
            conversationHistory.slice(0, -1), // Exclude the just-added user message
            message.text || '',
            message.images || [],
            enableSearch === true,
            (chunk) => {
                // Stream chunks to client in SSE format
                res.write(`data: ${JSON.stringify({
                    choices: [{
                        delta: { content: chunk },
                        finish_reason: null
                    }]
                })}\n\n`);
            }
        );

        // Send completion signal
        res.write(`data: [DONE]\n\n`);
        res.end();

        // Save assistant message
        conversationService.addMessage(conversationId, 'assistant', {
            text: result.content,
            thoughts: result.thoughts || ''
        });

        // Update conversation title if needed
        await conversationService.updateTitleIfEmpty(conversationId);

        console.log(`[Chat Agent] User ${userId}, Conversation ${conversationId}: ${result.usage.total_tokens} tokens`);

    } catch (error) {
        console.error('[Chat Agent] Pipeline error:', error);
        res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
        res.end();
    }
}

/**
 * Handle regular model request (original logic)
 */
async function handleRegularModel(req, res, userId, conversationId, model, userContent, message) {
    // Get conversation context
    const contextMessages = conversationService.getConversationContext(conversationId);

    // Call newapi
    const response = await newapiClient.chatCompletions(contextMessages, model);

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // Stream the response
    const streamResult = await newapiClient.streamChatCompletion(
        response,
        (chunk) => {
            res.write(chunk);
        }
    );

    // End the stream
    res.end();

    // Post-processing: save assistant message and handle billing
    const assistantText = streamResult.fullText;

    conversationService.addMessage(conversationId, 'assistant', {
        text: assistantText
    });

    // Update conversation title if needed
    await conversationService.updateTitleIfEmpty(conversationId);

    // Calculate tokens
    let totalTokens = 0;

    if (streamResult.usage && streamResult.usage.total_tokens) {
        totalTokens = streamResult.usage.total_tokens;
    } else {
        // Fallback: try tokenize endpoint
        const tokenCount = await newapiClient.tokenize(contextMessages, model);
        if (tokenCount) {
            totalTokens = tokenCount;
        } else {
            // Fallback: estimate
            const allText = contextMessages.map(m =>
                typeof m.content === 'string' ? m.content : JSON.stringify(m.content)
            ).join(' ') + assistantText;

            totalTokens = newapiClient.estimateTokens(allText);
        }
    }

    console.log(`[Chat] User ${userId}, Conversation ${conversationId}: ${totalTokens} tokens`);

    // Process billing (dual-ledger)
    if (totalTokens > 0) {
        const billingResult = await billingService.processBilling(userId, totalTokens, {
            conversation_id: conversationId,
            model: model,
            messages: contextMessages.length + 1
        });

        if (!billingResult.success && billingResult.blocked) {
            console.error(`[Chat] User ${userId} has been blocked due to insufficient points`);
        }
    }
}

export default router;
