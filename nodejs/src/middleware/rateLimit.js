/**
 * Rate Limiting Middleware
 * Implements token bucket algorithm for smooth rate limiting
 */
import configService from '../services/configService.js';

// In-memory rate limit storage (per user)
const userLimits = new Map();
const userStreamCounts = new Map();

// Clean up old entries every 5 minutes
setInterval(() => {
    const now = Date.now();
    for (const [key, data] of userLimits.entries()) {
        if (now - data.lastRefill > 5 * 60 * 1000) {
            userLimits.delete(key);
        }
    }
}, 5 * 60 * 1000);

/**
 * Rate limiter using token bucket algorithm
 */
export function rateLimiter(req, res, next) {
    const config = configService.getRateLimitConfig();
    const userId = req.session?.userId || req.ip;
    const key = `user:${userId}`;

    const now = Date.now();

    // Get or create rate limit entry
    let limitData = userLimits.get(key);

    if (!limitData) {
        limitData = {
            tokens: config.maxRequests,
            lastRefill: now
        };
        userLimits.set(key, limitData);
    }

    // Refill tokens based on time passed
    const timePassed = now - limitData.lastRefill;
    const tokensToAdd = (timePassed / config.windowMs) * config.maxRequests;

    limitData.tokens = Math.min(config.maxRequests, limitData.tokens + tokensToAdd);
    limitData.lastRefill = now;

    // Check if request can proceed
    if (limitData.tokens < 1) {
        const retryAfter = Math.ceil((1 - limitData.tokens) / config.maxRequests * config.windowMs / 1000);

        return res.status(429).json({
            error: 'Too Many Requests',
            message: 'Rate limit exceeded. Please try again later.',
            retryAfter: retryAfter
        });
    }

    // Consume one token
    limitData.tokens -= 1;

    next();
}

/**
 * Stream concurrency limiter
 */
export function streamLimiter(req, res, next) {
    const config = configService.getRateLimitConfig();
    const userId = req.session?.userId || req.ip;
    const key = `stream:${userId}`;

    const currentCount = userStreamCounts.get(key) || 0;

    if (currentCount >= config.maxConcurrentStreams) {
        return res.status(429).json({
            error: 'Too Many Concurrent Streams',
            message: `You can only have ${config.maxConcurrentStreams} concurrent chat streams.`
        });
    }

    // Increment counter
    userStreamCounts.set(key, currentCount + 1);

    // Decrement on response finish
    res.on('finish', () => {
        const count = userStreamCounts.get(key) || 0;
        if (count > 0) {
            userStreamCounts.set(key, count - 1);
        }
    });

    res.on('close', () => {
        const count = userStreamCounts.get(key) || 0;
        if (count > 0) {
            userStreamCounts.set(key, count - 1);
        }
    });

    next();
}

export default { rateLimiter, streamLimiter };
