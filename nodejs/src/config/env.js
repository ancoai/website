/**
 * Environment Configuration Loader
 */
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env file
dotenv.config({ path: join(__dirname, '../../.env') });

export const config = {
    // Server
    nodeEnv: process.env.NODE_ENV || 'production',
    port: parseInt(process.env.PORT || '3000', 10),
    host: process.env.HOST || '0.0.0.0',
    baseUrl: process.env.BASE_URL || 'http://localhost:3000',

    // Session
    sessionSecret: process.env.SESSION_SECRET || 'change-this-to-a-random-secret-key-min-32-chars-long',

    // Database
    databasePath: process.env.DATABASE_PATH || join(__dirname, '../../data/mika.db'),

    // Aurora (can be overridden by database config)
    aurora: {
        baseUrl: process.env.AURORA_BASE_URL || '',
        clientId: process.env.AURORA_CLIENT_ID || '',
        clientSecret: process.env.AURORA_CLIENT_SECRET || '',
        redirectUri: process.env.AURORA_REDIRECT_URI || '',
        serviceKey: process.env.AURORA_SERVICE_KEY || 'ai_generate'
    },

    // newapi (can be overridden by database config)
    newapi: {
        baseUrl: process.env.NEWAPI_BASE_URL || '',
        apiKey: process.env.NEWAPI_API_KEY || ''
    },

    // Billing defaults
    billing: {
        thresholdTokens: parseInt(process.env.BILLING_THRESHOLD_TOKENS || '10000', 10),
        auroraDeductionUnit: parseInt(process.env.AURORA_DEDUCTION_UNIT || '10', 10)
    },

    // Rate limiting
    rateLimit: {
        windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
        maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '30', 10),
        maxConcurrentStreams: parseInt(process.env.RATE_LIMIT_MAX_CONCURRENT_STREAMS || '3', 10)
    },

    // Logging
    logLevel: process.env.LOG_LEVEL || 'info'
};

export default config;
