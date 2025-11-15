/**
 * Admin Routes
 * Administrative API endpoints
 */
import express from 'express';
import adminGuard from '../middleware/adminGuard.js';
import configService from '../services/configService.js';
import billingService from '../services/billingService.js';
import userService from '../services/userService.js';
import newapiClient from '../services/newapiClient.js';
import auroraClient from '../services/auroraClient.js';

const router = express.Router();

/**
 * GET /admin/api/config
 * Get all configuration
 */
router.get('/config', adminGuard, (req, res) => {
    try {
        const configs = configService.getAll();

        // Sanitize sensitive data
        if (configs.aurora_oauth && configs.aurora_oauth.client_secret) {
            configs.aurora_oauth.client_secret = '***';
        }
        if (configs.newapi && configs.newapi.api_key) {
            configs.newapi.api_key = newapiClient.sanitizeApiKey(configs.newapi.api_key);
        }

        res.json(configs);
    } catch (error) {
        console.error('Get config error:', error);
        res.status(500).json({
            error: 'Failed to fetch configuration',
            message: error.message
        });
    }
});

/**
 * POST /admin/api/config/aurora
 * Set Aurora OAuth2 configuration
 */
router.post('/config/aurora', adminGuard, (req, res) => {
    try {
        const { base_url, client_id, client_secret, redirect_uri, service_key } = req.body;

        if (!base_url || !client_id || !client_secret || !redirect_uri) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'base_url, client_id, client_secret, and redirect_uri are required'
            });
        }

        configService.setAuroraConfig({
            base_url,
            client_id,
            client_secret,
            redirect_uri,
            service_key: service_key || 'ai_generate'
        });

        res.json({ success: true, message: 'Aurora configuration saved' });
    } catch (error) {
        console.error('Set Aurora config error:', error);
        res.status(500).json({
            error: 'Failed to save Aurora configuration',
            message: error.message
        });
    }
});

/**
 * POST /admin/api/config/newapi
 * Set newapi configuration
 */
router.post('/config/newapi', adminGuard, async (req, res) => {
    try {
        const { base_url, api_key } = req.body;

        console.log('[Admin] newapi config request:', {
            base_url: base_url ? base_url.substring(0, 30) + '...' : 'empty',
            api_key: api_key ? 'provided' : 'empty'
        });

        if (!base_url || !api_key) {
            console.log('[Admin] newapi config validation failed: missing fields');
            return res.status(400).json({
                error: 'Bad Request',
                message: 'base_url and api_key are required'
            });
        }

        // Save configuration first
        configService.setNewapiConfig({ base_url, api_key });

        // Test the configuration
        try {
            console.log('[Admin] Testing newapi connection...');
            const models = await newapiClient.getModels();

            console.log(`[Admin] newapi test successful: ${models.length} models found`);
            res.json({
                success: true,
                message: 'newapi configuration saved and tested',
                models_count: models.length
            });
        } catch (testError) {
            console.error('[Admin] newapi test failed:', testError.message);

            // Check if it's a Cloudflare/firewall issue (403/5xx)
            if (testError.message.includes('403') ||
                testError.message.includes('Forbidden') ||
                testError.message.includes('503') ||
                testError.message.includes('challenge')) {
                console.log('[Admin] Firewall/Cloudflare detected, keeping configuration');
                return res.json({
                    success: true,
                    message: 'Configuration saved (connection test blocked by firewall)',
                    models_count: 0,
                    warning: 'Cannot test from server due to firewall/Cloudflare protection. Configuration saved. Please test from user interface.'
                });
            }

            // For other errors, revert configuration
            configService.setNewapiConfig({ base_url: '', api_key: '', configured: false });

            return res.status(400).json({
                error: 'Configuration Test Failed',
                message: `Failed to connect to newapi: ${testError.message}`
            });
        }
    } catch (error) {
        console.error('[Admin] Set newapi config error:', error);
        res.status(500).json({
            error: 'Failed to save newapi configuration',
            message: error.message
        });
    }
});

/**
 * POST /admin/api/config/models
 * Set models configuration
 */
router.post('/config/models', adminGuard, (req, res) => {
    try {
        const { default_model, enabled_models, model_aliases } = req.body;

        const config = {
            default_model: default_model || 'gpt-4o-mini',
            enabled_models: enabled_models || [],
            model_aliases: model_aliases || {}
        };

        configService.setModelsConfig(config);

        res.json({ success: true, message: 'Models configuration saved' });
    } catch (error) {
        console.error('Set models config error:', error);
        res.status(500).json({
            error: 'Failed to save models configuration',
            message: error.message
        });
    }
});

/**
 * GET /admin/api/models/available
 * Get all available models from newapi
 */
router.get('/models/available', adminGuard, async (req, res) => {
    try {
        if (!configService.isNewapiConfigured()) {
            return res.status(400).json({
                error: 'newapi Not Configured',
                message: 'Please configure newapi first'
            });
        }

        const models = await newapiClient.getModels();

        res.json({ models });
    } catch (error) {
        console.error('Get available models error:', error);
        res.status(500).json({
            error: 'Failed to fetch models',
            message: error.message
        });
    }
});

/**
 * POST /admin/api/config/billing
 * Set billing configuration
 */
router.post('/config/billing', adminGuard, (req, res) => {
    try {
        const { thresholdTokens, auroraDeductionUnit } = req.body;

        if (!thresholdTokens || !auroraDeductionUnit) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'thresholdTokens and auroraDeductionUnit are required'
            });
        }

        configService.setBillingConfig({
            thresholdTokens: parseInt(thresholdTokens, 10),
            auroraDeductionUnit: parseInt(auroraDeductionUnit, 10)
        });

        res.json({ success: true, message: 'Billing configuration saved' });
    } catch (error) {
        console.error('Set billing config error:', error);
        res.status(500).json({
            error: 'Failed to save billing configuration',
            message: error.message
        });
    }
});

/**
 * POST /admin/api/config/rate-limit
 * Set rate limit configuration
 */
router.post('/config/rate-limit', adminGuard, (req, res) => {
    try {
        const { windowMs, maxRequests, maxConcurrentStreams } = req.body;

        const config = {
            windowMs: parseInt(windowMs, 10) || 60000,
            maxRequests: parseInt(maxRequests, 10) || 30,
            maxConcurrentStreams: parseInt(maxConcurrentStreams, 10) || 3
        };

        configService.setRateLimitConfig(config);

        res.json({ success: true, message: 'Rate limit configuration saved' });
    } catch (error) {
        console.error('Set rate limit config error:', error);
        res.status(500).json({
            error: 'Failed to save rate limit configuration',
            message: error.message
        });
    }
});

/**
 * GET /admin/api/billing/logs
 * Get all billing logs
 */
router.get('/billing/logs', adminGuard, (req, res) => {
    try {
        const limit = parseInt(req.query.limit || '100', 10);
        const offset = parseInt(req.query.offset || '0', 10);

        const logs = billingService.getAllBillingLogs(limit, offset);

        res.json({ logs });
    } catch (error) {
        console.error('Get billing logs error:', error);
        res.status(500).json({
            error: 'Failed to fetch billing logs',
            message: error.message
        });
    }
});

/**
 * GET /admin/api/usage/:user_id
 * Get usage statistics for a specific user
 */
router.get('/usage/:user_id', adminGuard, (req, res) => {
    try {
        const userId = parseInt(req.params.user_id, 10);

        if (isNaN(userId)) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'Invalid user ID'
            });
        }

        const stats = billingService.getUserUsageStats(userId);
        const user = userService.findById(userId);

        if (!user) {
            return res.status(404).json({
                error: 'Not Found',
                message: 'User not found'
            });
        }

        res.json({
            user: {
                id: user.id,
                email: user.email,
                is_blocked: user.is_blocked === 1
            },
            usage: stats
        });
    } catch (error) {
        console.error('Get user usage error:', error);
        res.status(500).json({
            error: 'Failed to fetch user usage',
            message: error.message
        });
    }
});

/**
 * GET /admin/api/users
 * Get all users
 */
router.get('/users', adminGuard, (req, res) => {
    try {
        const limit = parseInt(req.query.limit || '100', 10);
        const offset = parseInt(req.query.offset || '0', 10);

        const users = userService.getAllUsers(limit, offset);

        res.json({ users });
    } catch (error) {
        console.error('Get users error:', error);
        res.status(500).json({
            error: 'Failed to fetch users',
            message: error.message
        });
    }
});

/**
 * POST /admin/api/users/:user_id/block
 * Block/unblock user
 */
router.post('/users/:user_id/block', adminGuard, (req, res) => {
    try {
        const userId = parseInt(req.params.user_id, 10);
        const { blocked } = req.body;

        if (isNaN(userId)) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'Invalid user ID'
            });
        }

        userService.setBlocked(userId, blocked === true);

        res.json({
            success: true,
            message: blocked ? 'User blocked' : 'User unblocked'
        });
    } catch (error) {
        console.error('Block user error:', error);
        res.status(500).json({
            error: 'Failed to update user status',
            message: error.message
        });
    }
});

/**
 * GET /admin/api/status
 * Get system status
 */
router.get('/status', adminGuard, (req, res) => {
    try {
        const status = {
            aurora_configured: configService.isAuroraConfigured(),
            newapi_configured: configService.isNewapiConfigured()
        };

        res.json(status);
    } catch (error) {
        console.error('Get status error:', error);
        res.status(500).json({
            error: 'Failed to fetch status',
            message: error.message
        });
    }
});

/**
 * GET /admin/api/agent/variants
 * Get all virtual model variants for Agent configuration
 */
router.get('/agent/variants', adminGuard, async (req, res) => {
    try {
        const modelResolver = (await import('../services/modelResolver.js')).default;
        const variants = await modelResolver.getAllVariants();

        res.json({
            success: true,
            variants: variants
        });
    } catch (error) {
        console.error('Get Agent variants error:', error);
        res.status(500).json({
            error: 'Failed to fetch Agent variants',
            message: error.message
        });
    }
});

/**
 * GET /admin/api/config/agent
 * Get Agent configuration
 */
router.get('/config/agent', adminGuard, (req, res) => {
    try {
        const agentConfig = configService.getAgentConfig();

        res.json({
            success: true,
            config: agentConfig
        });
    } catch (error) {
        console.error('Get Agent config error:', error);
        res.status(500).json({
            error: 'Failed to fetch Agent configuration',
            message: error.message
        });
    }
});

/**
 * POST /admin/api/config/agent
 * Update Agent configuration
 */
router.post('/config/agent', adminGuard, (req, res) => {
    try {
        const { enabled, submodels, normalize_model, final_model, thinking_budget, default_search_enabled } = req.body;

        // Validate required fields if enabled
        if (enabled) {
            if (!submodels || !Array.isArray(submodels) || submodels.length === 0) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'At least one submodel is required when Agent is enabled'
                });
            }

            if (!normalize_model) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'Normalize model is required when Agent is enabled'
                });
            }

            if (!final_model) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'Final model is required when Agent is enabled'
                });
            }

            // Validate that final_model ends with -gemini
            if (!final_model.endsWith('-gemini')) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'Final model must be a Gemini variant (ending with -gemini)'
                });
            }

            // Validate that submodels and normalize_model end with -openai
            for (const submodel of submodels) {
                if (!submodel.endsWith('-openai')) {
                    return res.status(400).json({
                        error: 'Bad Request',
                        message: `Submodel "${submodel}" must be an OpenAI variant (ending with -openai)`
                    });
                }
            }

            if (!normalize_model.endsWith('-openai')) {
                return res.status(400).json({
                    error: 'Bad Request',
                    message: 'Normalize model must be an OpenAI variant (ending with -openai)'
                });
            }
        }

        // Save configuration
        configService.setAgentConfig({
            enabled: enabled === true,
            submodels: submodels || [],
            normalize_model: normalize_model || '',
            final_model: final_model || '',
            thinking_budget: thinking_budget || 4096,
            default_search_enabled: default_search_enabled === true
        });

        res.json({
            success: true,
            message: 'Agent configuration saved successfully'
        });
    } catch (error) {
        console.error('Update Agent config error:', error);
        res.status(500).json({
            error: 'Failed to update Agent configuration',
            message: error.message
        });
    }
});

export default router;
