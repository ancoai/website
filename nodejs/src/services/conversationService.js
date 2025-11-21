/**
 * Conversation Service
 * Manages conversations and messages
 */
import db from '../db/client.js';
import { nanoid } from 'nanoid';

class ConversationService {
    /**
     * Create a new conversation
     */
    create(userId, title = 'New Conversation', model = null) {
        const id = nanoid();

        db.prepare(`
            INSERT INTO conversations (id, user_id, title, model)
            VALUES (?, ?, ?, ?)
        `).run(id, userId, title, model);

        return this.getById(id);
    }

    /**
     * Get conversation by ID
     */
    getById(conversationId) {
        return db.prepare(`
            SELECT * FROM conversations WHERE id = ?
        `).get(conversationId);
    }

    /**
     * Get conversation with ownership check
     */
    getByIdForUser(conversationId, userId) {
        const conversation = db.prepare(`
            SELECT * FROM conversations
            WHERE id = ? AND user_id = ?
        `).get(conversationId, userId);

        return conversation;
    }

    /**
     * Get all conversations for user
     */
    getAllForUser(userId, limit = 50, offset = 0) {
        return db.prepare(`
            SELECT c.*,
                   (SELECT COUNT(*) FROM messages WHERE conversation_id = c.id) as message_count
            FROM conversations c
            WHERE c.user_id = ?
            ORDER BY c.updated_at DESC
            LIMIT ? OFFSET ?
        `).all(userId, limit, offset);
    }

    /**
     * Update conversation
     */
    update(conversationId, updates) {
        const allowedFields = ['title', 'model'];
        const fields = [];
        const values = [];

        for (const [key, value] of Object.entries(updates)) {
            if (allowedFields.includes(key)) {
                fields.push(`${key} = ?`);
                values.push(value);
            }
        }

        if (fields.length === 0) {
            return this.getById(conversationId);
        }

        fields.push('updated_at = CURRENT_TIMESTAMP');
        values.push(conversationId);

        db.prepare(`
            UPDATE conversations
            SET ${fields.join(', ')}
            WHERE id = ?
        `).run(...values);

        return this.getById(conversationId);
    }

    /**
     * Delete conversation
     */
    delete(conversationId) {
        db.prepare('DELETE FROM conversations WHERE id = ?').run(conversationId);
    }

    /**
     * Delete conversation with ownership check
     */
    deleteForUser(conversationId, userId) {
        const result = db.prepare(`
            DELETE FROM conversations
            WHERE id = ? AND user_id = ?
        `).run(conversationId, userId);

        return result.changes > 0;
    }

    /**
     * Add message to conversation
     */
    addMessage(conversationId, role, content) {
        const id = nanoid();
        const contentJson = JSON.stringify(content);

        db.prepare(`
            INSERT INTO messages (id, conversation_id, role, content_json)
            VALUES (?, ?, ?, ?)
        `).run(id, conversationId, role, contentJson);

        // Update conversation timestamp
        db.prepare(`
            UPDATE conversations
            SET updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `).run(conversationId);

        return this.getMessage(id);
    }

    /**
     * Get message by ID
     */
    getMessage(messageId) {
        const message = db.prepare(`
            SELECT * FROM messages WHERE id = ?
        `).get(messageId);

        if (message && message.content_json) {
            message.content = JSON.parse(message.content_json);
            delete message.content_json;
        }

        return message;
    }

    /**
     * Get all messages for conversation
     */
    getMessages(conversationId, limit = 100, offset = 0) {
        const messages = db.prepare(`
            SELECT * FROM messages
            WHERE conversation_id = ?
            ORDER BY created_at ASC
            LIMIT ? OFFSET ?
        `).all(conversationId, limit, offset);

        return messages.map(msg => {
            if (msg.content_json) {
                msg.content = JSON.parse(msg.content_json);
                delete msg.content_json;
            }
            return msg;
        });
    }

    /**
     * Get conversation context for AI (formatted messages)
     */
    getConversationContext(conversationId, maxMessages = 50) {
        const messages = this.getMessages(conversationId, maxMessages);

        return messages.map(msg => {
            const content = msg.content;

            // Handle different content formats
            if (typeof content === 'string') {
                return { role: msg.role, content: content };
            }

            // Handle structured content (text + images)
            if (content.text !== undefined) {
                if (content.images && content.images.length > 0) {
                    // Multi-modal message
                    const contentArray = [
                        { type: 'text', text: content.text }
                    ];

                    for (const imageData of content.images) {
                        contentArray.push({
                            type: 'image_url',
                            image_url: {
                                url: imageData
                            }
                        });
                    }

                    return { role: msg.role, content: contentArray };
                } else {
                    // Text-only message
                    return { role: msg.role, content: content.text };
                }
            }

            // Fallback
            return { role: msg.role, content: JSON.stringify(content) };
        });
    }

    /**
     * Generate conversation title from first messages
     * Uses AI to generate a title if configured, otherwise truncates
     */
    async generateTitle(conversationId) {
        const messages = this.getMessages(conversationId, 2);

        if (messages.length === 0) {
            return 'New Conversation';
        }

        // Get first user message
        const firstUserMessage = messages.find(m => m.role === 'user');
        if (!firstUserMessage) {
            return 'New Conversation';
        }

        const content = firstUserMessage.content;
        let text = '';

        if (typeof content === 'string') {
            text = content;
        } else if (content.text) {
            text = content.text;
        }

        if (!text) {
            return 'New Conversation';
        }

        // Try to use AI to generate title
        try {
            const configService = (await import('./configService.js')).default;
            const newapiClient = (await import('./newapiClient.js')).default;

            if (configService.isNewapiConfigured()) {
                const modelsConfig = configService.getModelsConfig();
                const model = modelsConfig.title_generation_model || modelsConfig.default_model || 'gpt-4o-mini';

                console.log(`[Title Generation] Using model: ${model}`);

                // Create a prompt for title generation
                const titleMessages = [
                    {
                        role: 'system',
                        content: 'Generate a concise 3-6 word title for this conversation. Only return the title, nothing else.'
                    },
                    {
                        role: 'user',
                        content: text.substring(0, 200)
                    }
                ];

                const response = await newapiClient.chatCompletions(titleMessages, model, { stream: false, max_tokens: 20 });

                // For non-streaming, read the response
                if (response.ok) {
                    const data = await response.json();
                    const generatedTitle = data.choices?.[0]?.message?.content?.trim();
                    if (generatedTitle && generatedTitle.length > 0 && generatedTitle.length < 100) {
                        console.log(`[Title Generation] AI generated: "${generatedTitle}"`);
                        return generatedTitle.replace(/^["']|["']$/g, ''); // Remove quotes
                    }
                }
            }
        } catch (error) {
            console.log('[Title Generation] AI generation failed, using fallback:', error.message);
        }

        // Fallback: Truncate to 50 characters
        if (text.length > 50) {
            return text.substring(0, 47) + '...';
        }

        return text || 'New Conversation';
    }

    /**
     * Update conversation title if empty
     */
    async updateTitleIfEmpty(conversationId) {
        const conversation = this.getById(conversationId);

        if (!conversation || conversation.title !== 'New Conversation') {
            return;
        }

        const title = await this.generateTitle(conversationId);
        this.update(conversationId, { title });
    }

    /**
     * Count total messages in conversation
     */
    getMessageCount(conversationId) {
        const result = db.prepare(`
            SELECT COUNT(*) as count FROM messages WHERE conversation_id = ?
        `).get(conversationId);

        return result.count;
    }
}

export default new ConversationService();
