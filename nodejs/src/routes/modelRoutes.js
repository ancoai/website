/**
 * Model Routes
 * Get available AI models
 */
import express from 'express';
import authGuard from '../middleware/authGuard.js';
import newapiClient from '../services/newapiClient.js';
import configService from '../services/configService.js';

const router = express.Router();

/**
 * GET /api/models
 * Get list of enabled models (including Agent if configured)
 */
router.get('/', authGuard, async (req, res) => {
    try {
        if (!configService.isNewapiConfigured()) {
            return res.json({
                models: [],
                default_model: 'gpt-4o-mini',
                error: 'newapi not configured'
            });
        }

        // Get models from newapi
        const allModels = await newapiClient.getModels();

        // Get model configuration
        const modelsConfig = configService.getModelsConfig();

        // Filter enabled models
        let enabledModels = allModels;

        if (modelsConfig.enabled_models && modelsConfig.enabled_models.length > 0) {
            enabledModels = allModels.filter(model =>
                modelsConfig.enabled_models.includes(model.id)
            );
        }

        // Apply aliases
        if (modelsConfig.model_aliases) {
            enabledModels = enabledModels.map(model => ({
                ...model,
                display_name: modelsConfig.model_aliases[model.id] || model.id
            }));
        }

        // Check if Agent should be added
        const agentConfig = configService.getAgentConfig();
        if (agentConfig.enabled) {
            // Add Agent as a special model at the beginning of the list
            enabledModels.unshift({
                id: 'agent',
                display_name: 'Agent (Multi-Model Collaboration)',
                type: 'special',
                description: 'Advanced multi-model pipeline with thinking and optional search'
            });
        }

        res.json({
            models: enabledModels,
            default_model: modelsConfig.default_model || 'gpt-4o-mini'
        });
    } catch (error) {
        console.error('Get models error:', error);
        res.status(500).json({
            error: 'Failed to fetch models',
            message: error.message,
            models: [],
            default_model: 'gpt-4o-mini'
        });
    }
});

export default router;
