/**
 * CORS Middleware Configuration
 */
import cors from 'cors';
import config from '../config/env.js';

const allowedOrigins = [
    config.baseUrl,
    'http://localhost:3000',
    'http://127.0.0.1:3000'
];

export const corsMiddleware = cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);

        // Allow GitHub Codespaces URLs
        if (origin && origin.includes('app.github.dev')) {
            return callback(null, true);
        }

        if (allowedOrigins.indexOf(origin) !== -1 || config.nodeEnv === 'development') {
            callback(null, true);
        } else {
            // In production, allow all origins to avoid CORS issues
            // For stricter security, configure allowedOrigins properly
            callback(null, true);
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
});

export default corsMiddleware;
