/**
 * Model Resolver
 * Resolves virtual model names to actual API endpoints and formats
 */
import configService from './configService.js';

class ModelResolver {
    /**
     * Resolve a virtual model name to its API configuration
     * @param {string} virtualName - The virtual model name (e.g., "gemini-2.5-pro-gemini", "gpt-4o-mini-openai", "gpt-4o-mini")
     * @returns {Object} - { origin_name, callFormat, endpoint, rootBase }
     */
    resolve(virtualName) {
        const newapiConfig = configService.getNewapiConfig();
        const newapiBaseUrl = newapiConfig.base_url;

        if (!newapiBaseUrl) {
            throw new Error('newapi base URL not configured');
        }

        // Calculate root_base by removing trailing /v1
        const rootBase = newapiBaseUrl.replace(/\/v1$/, '');

        // Case 1: Ends with "-gemini" → Google API format
        if (virtualName.endsWith('-gemini')) {
            const originName = virtualName.slice(0, -7); // Remove "-gemini"
            return {
                origin_name: originName,
                callFormat: 'google',
                endpoint: `${rootBase}/v1beta/models/${originName}:generateContent`,
                rootBase: rootBase
            };
        }

        // Case 2: Ends with "-openai" → OpenAI format
        if (virtualName.endsWith('-openai')) {
            const originName = virtualName.slice(0, -7); // Remove "-openai"
            return {
                origin_name: originName,
                callFormat: 'openai',
                endpoint: `${newapiBaseUrl}/chat/completions`,
                rootBase: rootBase
            };
        }

        // Case 3: No suffix → Default to OpenAI format
        return {
            origin_name: virtualName,
            callFormat: 'openai',
            endpoint: `${newapiBaseUrl}/chat/completions`,
            rootBase: rootBase
        };
    }

    /**
     * Check if a model name is a Gemini model
     */
    isGeminiModel(modelName) {
        const normalized = modelName.toLowerCase();
        return normalized.includes('gemini');
    }

    /**
     * Generate virtual variants for a given model
     * @param {string} originName - The origin model name
     * @returns {Object} - { openai_variant, gemini_variant (if applicable) }
     */
    generateVariants(originName) {
        const variants = {
            openai_variant: `${originName}-openai`
        };

        if (this.isGeminiModel(originName)) {
            variants.gemini_variant = `${originName}-gemini`;
        }

        return variants;
    }

    /**
     * Get all available variants from raw models
     * This is used in Agent configuration UI
     */
    async getAllVariants() {
        const newapiClient = (await import('./newapiClient.js')).default;

        try {
            const rawModels = await newapiClient.getModels();
            const variants = [];

            for (const model of rawModels) {
                const originName = model.id;
                const modelVariants = this.generateVariants(originName);

                // Add OpenAI variant
                variants.push({
                    virtual_name: modelVariants.openai_variant,
                    origin_name: originName,
                    call_format: 'openai',
                    display_name: `${originName} (OpenAI)`
                });

                // Add Gemini variant if applicable
                if (modelVariants.gemini_variant) {
                    variants.push({
                        virtual_name: modelVariants.gemini_variant,
                        origin_name: originName,
                        call_format: 'google',
                        display_name: `${originName} (Google)`
                    });
                }
            }

            return variants;
        } catch (error) {
            console.error('[ModelResolver] Failed to generate variants:', error.message);
            return [];
        }
    }

    /**
     * Validate that a virtual name can be resolved
     */
    isValidVirtualName(virtualName) {
        try {
            this.resolve(virtualName);
            return true;
        } catch (error) {
            return false;
        }
    }
}

export default new ModelResolver();
