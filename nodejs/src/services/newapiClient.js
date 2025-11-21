/**
 * newapi Client
 * Handles OpenAI-compatible API calls to newapi gateway
 */
import fetch from 'node-fetch';
import configService from './configService.js';
import { createParser } from 'eventsource-parser';

class NewapiClient {
    /**
     * Get base URL and API key from config
     */
    getConfig() {
        const config = configService.getNewapiConfig();
        if (!config.base_url || !config.api_key) {
            throw new Error('newapi not configured');
        }
        return config;
    }

    /**
     * Get available models from newapi
     */
    async getModels() {
        const config = this.getConfig();

        const response = await fetch(`${config.base_url}/models`, {
            headers: {
                'Authorization': `Bearer ${config.api_key}`
            }
        });

        if (!response.ok) {
            throw new Error(`Failed to fetch models: ${response.statusText}`);
        }

        const data = await response.json();
        return data.data || [];
    }

    /**
     * Call chat completions API (supports both streaming and non-streaming)
     */
    async chatCompletions(messages, model, options = {}) {
        const config = this.getConfig();

        const requestBody = {
            model: model,
            messages: messages,
            stream: options.stream !== false, // Default to true
            ...options
        };

        const response = await fetch(`${config.base_url}/chat/completions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${config.api_key}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Chat completion failed: ${error}`);
        }

        return response;
    }

    /**
     * Tokenize messages to get token count
     */
    async tokenize(messages, model) {
        const config = this.getConfig();

        try {
            const response = await fetch(`${config.base_url}/tokenize`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${config.api_key}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    model: model,
                    messages: messages
                })
            });

            if (response.ok) {
                const data = await response.json();
                return data.total_tokens || 0;
            }
        } catch (error) {
            console.warn('Tokenize endpoint not available, will use usage from completion');
        }

        return null;
    }

    /**
     * Estimate token count (fallback method)
     */
    estimateTokens(text) {
        // Rough estimation: ~4 characters per token
        return Math.ceil(text.length / 4);
    }

    /**
     * Parse SSE stream and extract usage information
     */
    async parseStreamForUsage(response) {
        let usage = null;
        let fullText = '';

        return new Promise((resolve, reject) => {
            const parser = createParser((event) => {
                if (event.type === 'event') {
                    if (event.data === '[DONE]') {
                        return;
                    }

                    try {
                        const data = JSON.parse(event.data);

                        // Collect text content
                        if (data.choices && data.choices[0]?.delta?.content) {
                            fullText += data.choices[0].delta.content;
                        }

                        // Extract usage if available
                        if (data.usage) {
                            usage = data.usage;
                        }
                    } catch (err) {
                        // Ignore parse errors for individual chunks
                    }
                }
            });

            response.body.on('data', (chunk) => {
                parser.feed(chunk.toString());
            });

            response.body.on('end', () => {
                resolve({ usage, fullText });
            });

            response.body.on('error', (err) => {
                reject(err);
            });
        });
    }

    /**
     * Stream chat completion with forwarding
     */
    streamChatCompletion(response, writeCallback, options = {}) {
        let usage = null;
        let fullText = '';
        let buffer = '';

        return new Promise((resolve, reject) => {
            const parser = createParser((event) => {
                if (event.type === 'event') {
                    if (event.data === '[DONE]') {
                        writeCallback('data: [DONE]\n\n');
                        return;
                    }

                    try {
                        const data = JSON.parse(event.data);

                        // Collect text content
                        if (data.choices && data.choices[0]?.delta?.content) {
                            fullText += data.choices[0].delta.content;
                        }

                        // Extract usage if available
                        if (data.usage) {
                            usage = data.usage;
                        }

                        // Forward to client
                        writeCallback(`data: ${event.data}\n\n`);
                    } catch (err) {
                        // Forward raw data even if parse fails
                        writeCallback(`data: ${event.data}\n\n`);
                    }
                }
            });

            response.body.on('data', (chunk) => {
                parser.feed(chunk.toString());
            });

            response.body.on('end', () => {
                resolve({ usage, fullText });
            });

            response.body.on('error', (err) => {
                reject(err);
            });
        });
    }

    /**
     * Sanitize API key for logging (show only first 4 chars)
     */
    sanitizeApiKey(apiKey) {
        if (!apiKey) return '****';
        return apiKey.substring(0, 4) + '***';
    }
}

export default new NewapiClient();
