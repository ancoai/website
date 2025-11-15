/**
 * Configuration Service
 * Manages system configuration stored in database
 */
import db from '../db/client.js';
import config from '../config/env.js';

class ConfigService {
    /**
     * Get configuration value by key
     */
    get(key) {
        const row = db.prepare('SELECT value_json FROM config WHERE key = ?').get(key);
        if (!row) return null;
        return JSON.parse(row.value_json);
    }

    /**
     * Set configuration value
     */
    set(key, value) {
        const valueJson = JSON.stringify(value);
        const stmt = db.prepare(`
            INSERT INTO config (key, value_json, updated_at)
            VALUES (?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(key) DO UPDATE SET
                value_json = excluded.value_json,
                updated_at = CURRENT_TIMESTAMP
        `);
        stmt.run(key, valueJson);
    }

    /**
     * Get all configuration
     */
    getAll() {
        const rows = db.prepare('SELECT key, value_json FROM config').all();
        const configs = {};
        for (const row of rows) {
            configs[row.key] = JSON.parse(row.value_json);
        }
        return configs;
    }

    /**
     * Get Aurora OAuth2 configuration
     */
    getAuroraConfig() {
        const dbConfig = this.get('aurora_oauth');
        if (dbConfig && dbConfig.configured) {
            return dbConfig;
        }
        // Fallback to environment variables
        return {
            base_url: config.aurora.baseUrl,
            client_id: config.aurora.clientId,
            client_secret: config.aurora.clientSecret,
            redirect_uri: config.aurora.redirectUri,
            service_key: config.aurora.serviceKey,
            configured: !!(config.aurora.baseUrl && config.aurora.clientId && config.aurora.clientSecret)
        };
    }

    /**
     * Set Aurora OAuth2 configuration
     */
    setAuroraConfig(auroraConfig) {
        this.set('aurora_oauth', {
            ...auroraConfig,
            configured: true
        });
    }

    /**
     * Get newapi configuration
     */
    getNewapiConfig() {
        const dbConfig = this.get('newapi');
        if (dbConfig && dbConfig.configured) {
            return dbConfig;
        }
        // Fallback to environment variables
        return {
            base_url: config.newapi.baseUrl,
            api_key: config.newapi.apiKey,
            configured: !!(config.newapi.baseUrl && config.newapi.apiKey)
        };
    }

    /**
     * Set newapi configuration
     */
    setNewapiConfig(newapiConfig) {
        this.set('newapi', {
            ...newapiConfig,
            configured: true
        });
    }

    /**
     * Get models configuration
     */
    getModelsConfig() {
        return this.get('models') || {
            default_model: 'gpt-4o-mini',
            enabled_models: [],
            model_aliases: {}
        };
    }

    /**
     * Set models configuration
     */
    setModelsConfig(modelsConfig) {
        this.set('models', modelsConfig);
    }

    /**
     * Get billing configuration
     */
    getBillingConfig() {
        const dbConfig = this.get('billing');
        if (dbConfig) return dbConfig;
        return config.billing;
    }

    /**
     * Set billing configuration
     */
    setBillingConfig(billingConfig) {
        this.set('billing', billingConfig);
    }

    /**
     * Get rate limit configuration
     */
    getRateLimitConfig() {
        const dbConfig = this.get('rate_limit');
        if (dbConfig) return dbConfig;
        return config.rateLimit;
    }

    /**
     * Set rate limit configuration
     */
    setRateLimitConfig(rateLimitConfig) {
        this.set('rate_limit', rateLimitConfig);
    }

    /**
     * Check if Aurora OAuth2 is configured
     */
    isAuroraConfigured() {
        const auroraConfig = this.getAuroraConfig();
        return auroraConfig.configured &&
               !!auroraConfig.base_url &&
               !!auroraConfig.client_id &&
               !!auroraConfig.client_secret;
    }

    /**
     * Check if newapi is configured
     */
    isNewapiConfigured() {
        const newapiConfig = this.getNewapiConfig();
        return newapiConfig.configured &&
               !!newapiConfig.base_url &&
               !!newapiConfig.api_key;
    }

    /**
     * Get Agent configuration
     */
    getAgentConfig() {
        return this.get('agent') || {
            enabled: false,
            submodels: [],
            normalize_model: '',
            final_model: '',
            thinking_budget: 4096,
            default_search_enabled: false
        };
    }

    /**
     * Set Agent configuration
     */
    setAgentConfig(agentConfig) {
        this.set('agent', agentConfig);
    }

    /**
     * Check if Agent is configured and enabled
     */
    isAgentConfigured() {
        const agentConfig = this.getAgentConfig();
        return agentConfig.enabled &&
               agentConfig.submodels && agentConfig.submodels.length > 0 &&
               !!agentConfig.normalize_model &&
               !!agentConfig.final_model;
    }
}

export default new ConfigService();
