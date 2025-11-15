/**
 * Agent Pipeline Service
 * Implements three-layer collaborative model system:
 * - Layer A: Submodel Array (parallel OpenAI calls)
 * - Layer B: Normalize Layer (OpenAI with function calling)
 * - Layer C: Final Brain (Gemini with thinking + search)
 */
import configService from './configService.js';
import modelResolver from './modelResolver.js';
import newapiClient from './newapiClient.js';
import geminiClient from './geminiClient.js';
import billingService from './billingService.js';

class AgentPipeline {
    /**
     * Execute the full Agent pipeline
     * @param {number} userId - User ID for billing
     * @param {Array} conversationHistory - Previous messages
     * @param {string} userMessage - Current user message
     * @param {Array} images - Optional images
     * @param {boolean} enableSearch - Whether to enable Google Search
     * @param {Function} streamCallback - Optional callback for streaming output
     */
    async execute(userId, conversationHistory, userMessage, images = [], enableSearch = false, streamCallback = null) {
        console.log('[AgentPipeline] Starting execution...');

        const agentConfig = configService.get('agent');
        if (!agentConfig || !agentConfig.enabled) {
            throw new Error('Agent is not enabled');
        }

        // Validate configuration
        if (!agentConfig.submodels || agentConfig.submodels.length === 0) {
            throw new Error('Agent submodels not configured');
        }
        if (!agentConfig.normalize_model) {
            throw new Error('Agent normalize model not configured');
        }
        if (!agentConfig.final_model) {
            throw new Error('Agent final model not configured');
        }

        let totalTokens = 0;

        try {
            // Layer A: Submodel Array
            const candidateList = await this.executeLayerA(conversationHistory, userMessage, images, agentConfig.submodels);
            totalTokens += candidateList.reduce((sum, c) => sum + (c.tokens || 0), 0);

            // Layer B: Normalize
            const normalized = await this.executeLayerB(candidateList, agentConfig.normalize_model);
            totalTokens += normalized.tokens || 0;

            // Layer C: Final Gemini
            const finalResult = await this.executeLayerC(
                userMessage,
                normalized.text,
                agentConfig.final_model,
                agentConfig.thinking_budget || 4096,
                enableSearch,
                streamCallback
            );
            totalTokens += finalResult.tokens || 0;

            // Process billing
            console.log(`[AgentPipeline] Total tokens used: ${totalTokens}`);
            await billingService.processBilling(userId, totalTokens, {
                model: 'agent',
                layers: {
                    layer_a: candidateList.length,
                    layer_b: 1,
                    layer_c: 1
                }
            });

            return {
                success: true,
                content: finalResult.content,
                thoughts: finalResult.thoughts,
                usage: {
                    total_tokens: totalTokens,
                    layer_breakdown: {
                        layer_a: candidateList.reduce((sum, c) => sum + (c.tokens || 0), 0),
                        layer_b: normalized.tokens || 0,
                        layer_c: finalResult.tokens || 0
                    }
                }
            };

        } catch (error) {
            console.error('[AgentPipeline] Execution failed:', error);

            // Still process billing for any tokens used
            if (totalTokens > 0) {
                await billingService.processBilling(userId, totalTokens, {
                    model: 'agent',
                    error: error.message
                });
            }

            throw error;
        }
    }

    /**
     * Layer A: Execute parallel submodel calls
     */
    async executeLayerA(conversationHistory, userMessage, images, submodels) {
        console.log(`[AgentPipeline Layer A] Executing ${submodels.length} submodels...`);

        const promises = submodels.map(virtualName =>
            this.callSubmodel(conversationHistory, userMessage, images, virtualName)
        );

        const results = await Promise.allSettled(promises);

        const candidateList = [];
        for (let i = 0; i < results.length; i++) {
            const result = results[i];
            if (result.status === 'fulfilled') {
                candidateList.push(result.value);
            } else {
                console.error(`[AgentPipeline Layer A] Submodel ${submodels[i]} failed:`, result.reason);
                // Continue with other models even if one fails
            }
        }

        if (candidateList.length === 0) {
            throw new Error('All submodels failed');
        }

        console.log(`[AgentPipeline Layer A] Completed with ${candidateList.length}/${submodels.length} successful calls`);
        return candidateList;
    }

    /**
     * Call a single submodel
     */
    async callSubmodel(conversationHistory, userMessage, images, virtualName) {
        const resolved = modelResolver.resolve(virtualName);

        // Build messages array
        const messages = [
            ...conversationHistory,
            {
                role: 'user',
                content: this.buildUserContent(userMessage, images)
            }
        ];

        // Call OpenAI-format API
        const response = await newapiClient.chatCompletions(messages, resolved.origin_name, {
            stream: false
        });

        const data = await response.json();

        // Extract response and tokens
        const assistantMessage = data.choices?.[0]?.message?.content || '';
        const tokens = data.usage?.total_tokens || 0;

        // Parse think/answer
        const parsed = this.parseThinkAnswer(assistantMessage);

        return {
            model: resolved.origin_name,
            think: parsed.think,
            answer: parsed.answer,
            tokens: tokens
        };
    }

    /**
     * Parse <think>...</think> tags from response
     */
    parseThinkAnswer(text) {
        const thinkMatch = text.match(/<think>([\s\S]*?)<\/think>/);
        const think = thinkMatch ? thinkMatch[1].trim() : '';
        const answer = think ? text.replace(/<think>[\s\S]*?<\/think>/, '').trim() : text;

        return { think, answer };
    }

    /**
     * Layer B: Normalize with function calling
     */
    async executeLayerB(candidateList, normalizeModel) {
        console.log('[AgentPipeline Layer B] Normalizing results...');

        const resolved = modelResolver.resolve(normalizeModel);

        // Build structured input
        const candidatesText = candidateList.map((c, i) => `
=== Model ${i + 1}: ${c.model} ===
<think>${c.think}</think>

Answer:
${c.answer}
`).join('\n\n');

        const messages = [
            {
                role: 'system',
                content: 'You are a text formatter. Your job is to organize and format the provided model responses into a clean, structured format. Do not change the content, only improve formatting and organization.'
            },
            {
                role: 'user',
                content: `Please format the following multi-model responses into a clean, well-organized structure. Preserve all <think> tags and content:\n\n${candidatesText}`
            }
        ];

        // Define function for normalization
        const functions = [{
            name: 'format_responses',
            description: 'Format and organize multiple model responses',
            parameters: {
                type: 'object',
                properties: {
                    normalized: {
                        type: 'string',
                        description: 'The formatted and organized text with all model responses'
                    }
                },
                required: ['normalized']
            }
        }];

        const response = await newapiClient.chatCompletions(messages, resolved.origin_name, {
            stream: false,
            functions: functions,
            function_call: { name: 'format_responses' }
        });

        const data = await response.json();
        const tokens = data.usage?.total_tokens || 0;

        // Extract function call result
        const functionCall = data.choices?.[0]?.message?.function_call;
        let normalizedText = candidatesText; // Fallback to original

        if (functionCall && functionCall.arguments) {
            try {
                const args = JSON.parse(functionCall.arguments);
                normalizedText = args.normalized || candidatesText;
            } catch (error) {
                console.warn('[AgentPipeline Layer B] Failed to parse function call arguments');
            }
        }

        console.log('[AgentPipeline Layer B] Normalization completed');
        return {
            text: normalizedText,
            tokens: tokens
        };
    }

    /**
     * Layer C: Final Gemini brain with thinking + optional search
     */
    async executeLayerC(userMessage, normalizedContext, finalModel, thinkingBudget, enableSearch, streamCallback) {
        console.log('[AgentPipeline Layer C] Executing final Gemini model...');

        const resolved = modelResolver.resolve(finalModel);

        // Build Gemini contents
        const contents = [
            {
                role: 'user',
                parts: [
                    { text: `User Question: ${userMessage}` }
                ]
            },
            {
                role: 'user',
                parts: [
                    { text: 'Below are analyses from multiple AI models (with their reasoning in <think> tags):\n\n' + normalizedContext }
                ]
            },
            {
                role: 'user',
                parts: [
                    { text: 'Based on the above analyses, please provide your own deep thinking and a comprehensive final answer to the user\'s question.' }
                ]
            }
        ];

        // Build generation config
        const generationConfig = geminiClient.buildGenerationConfig({
            thinking_budget: thinkingBudget
        });

        // Build tools
        const tools = geminiClient.buildTools(enableSearch);

        // Call Gemini
        const response = await geminiClient.generateContent(
            resolved.origin_name,
            contents,
            {
                generationConfig: generationConfig,
                tools: tools
            }
        );

        const data = await response.json();
        const parsed = geminiClient.parseResponse(data);

        // If streaming callback provided, stream the output
        if (streamCallback && parsed.text) {
            // Simulate streaming by sending chunks
            const chunks = this.splitIntoChunks(parsed.text, 50);
            for (const chunk of chunks) {
                streamCallback(chunk);
                await this.sleep(10); // Small delay for smoother streaming
            }
        }

        console.log('[AgentPipeline Layer C] Gemini execution completed');
        return {
            content: parsed.text,
            thoughts: parsed.thoughts,
            tokens: parsed.usage?.total_tokens || 0
        };
    }

    /**
     * Build user content with optional images
     */
    buildUserContent(text, images = []) {
        if (!images || images.length === 0) {
            return text;
        }

        const content = [{ type: 'text', text: text }];

        for (const image of images) {
            content.push({
                type: 'image_url',
                image_url: { url: image }
            });
        }

        return content;
    }

    /**
     * Split text into chunks for streaming
     */
    splitIntoChunks(text, chunkSize) {
        const words = text.split(' ');
        const chunks = [];
        let current = '';

        for (const word of words) {
            if (current.length + word.length + 1 > chunkSize) {
                chunks.push(current);
                current = word;
            } else {
                current += (current ? ' ' : '') + word;
            }
        }

        if (current) {
            chunks.push(current);
        }

        return chunks;
    }

    /**
     * Sleep utility
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

export default new AgentPipeline();
