/**
 * Gemini Client
 * Handles Google Gemini API calls via newapi gateway
 */
import fetch from 'node-fetch';
import configService from './configService.js';
import modelResolver from './modelResolver.js';

class GeminiClient {
    /**
     * Call Gemini generateContent API
     * @param {string} modelName - The Gemini model name (e.g., "gemini-2.5-pro")
     * @param {Array} contents - Gemini-format contents array
     * @param {Object} options - Additional options (generationConfig, tools, etc.)
     */
    async generateContent(modelName, contents, options = {}) {
        const newapiConfig = configService.getNewapiConfig();
        if (!newapiConfig.base_url || !newapiConfig.api_key) {
            throw new Error('newapi not configured');
        }

        // Resolve the endpoint
        const resolved = modelResolver.resolve(`${modelName}-gemini`);

        // Build request body
        const requestBody = {
            contents: contents,
            ...options
        };

        console.log(`[GeminiClient] Calling: ${resolved.endpoint}`);

        const response = await fetch(resolved.endpoint, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${newapiConfig.api_key}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Gemini API call failed: ${error}`);
        }

        return response;
    }

    /**
     * Convert OpenAI messages format to Gemini contents format
     */
    convertMessagesToContents(messages) {
        const contents = [];

        for (const msg of messages) {
            // Skip system messages (Gemini handles them differently)
            if (msg.role === 'system') {
                continue;
            }

            const parts = [];

            // Handle content (can be string or array)
            if (typeof msg.content === 'string') {
                parts.push({ text: msg.content });
            } else if (Array.isArray(msg.content)) {
                for (const item of msg.content) {
                    if (item.type === 'text') {
                        parts.push({ text: item.text });
                    } else if (item.type === 'image_url') {
                        // Handle base64 images
                        const base64Data = item.image_url.url.replace(/^data:image\/[a-z]+;base64,/, '');
                        parts.push({
                            inline_data: {
                                mime_type: 'image/jpeg',
                                data: base64Data
                            }
                        });
                    }
                }
            }

            contents.push({
                role: msg.role === 'assistant' ? 'model' : 'user',
                parts: parts
            });
        }

        return contents;
    }

    /**
     * Parse Gemini response and extract text/thoughts
     */
    parseResponse(responseData) {
        const result = {
            text: '',
            thoughts: '',
            usage: null
        };

        if (!responseData.candidates || responseData.candidates.length === 0) {
            return result;
        }

        const candidate = responseData.candidates[0];

        // Extract content parts
        if (candidate.content && candidate.content.parts) {
            for (const part of candidate.content.parts) {
                if (part.text) {
                    result.text += part.text;
                }
                if (part.thought) {
                    result.thoughts += part.thought;
                }
            }
        }

        // Extract usage information
        if (responseData.usageMetadata) {
            result.usage = {
                prompt_tokens: responseData.usageMetadata.promptTokenCount || 0,
                completion_tokens: responseData.usageMetadata.candidatesTokenCount || 0,
                total_tokens: responseData.usageMetadata.totalTokenCount || 0
            };
        }

        return result;
    }

    /**
     * Build Gemini generation config with thinking
     */
    buildGenerationConfig(options = {}) {
        const config = {
            thinkingConfig: {
                thinkingBudget: options.thinking_budget || 4096,
                includeThoughts: true
            }
        };

        // Add other generation config options
        if (options.temperature !== undefined) {
            config.temperature = options.temperature;
        }
        if (options.maxOutputTokens !== undefined) {
            config.maxOutputTokens = options.maxOutputTokens;
        }

        return config;
    }

    /**
     * Build tools array
     */
    buildTools(enableSearch = false) {
        if (!enableSearch) {
            return [];
        }

        return [{ google_search: {} }];
    }
}

export default new GeminiClient();
