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
    const rawConfig = configService.getRateLimitConfig();
    const windowMs = Math.max(1000, Number(rawConfig.windowMs) || 60000);
    const maxRequests = Math.max(5, Number(rawConfig.maxRequests) || 30);
    const userId = req.session?.userId || req.ip;
    const key = `user:${userId}`;

    const now = Date.now();

    // Get or create rate limit entry
    let limitData = userLimits.get(key);

    if (!limitData) {
        limitData = {
            tokens: maxRequests,
            lastRefill: now
        };
        userLimits.set(key, limitData);
    }

    // Refill tokens based on time passed
    const timePassed = now - limitData.lastRefill;
    const tokensToAdd = (timePassed / windowMs) * maxRequests;

    limitData.tokens = Math.min(maxRequests, limitData.tokens + tokensToAdd);
    limitData.lastRefill = now;

    // Check if request can proceed
    if (limitData.tokens < 1) {
        const retryAfter = Math.ceil((1 - limitData.tokens) / maxRequests * windowMs / 1000);

        res.setHeader('Retry-After', retryAfter);

        return res.status(429).json({
            error: '请求过多',
            message: '超出速率限制。请稍后再试。',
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
    const rawConfig = configService.getRateLimitConfig();
    const maxConcurrentStreams = Math.max(1, Number(rawConfig.maxConcurrentStreams) || 3);
    const userId = req.session?.userId || req.ip;
    const key = `stream:${userId}`;

    const currentCount = userStreamCounts.get(key) || 0;

    if (currentCount >= maxConcurrentStreams) {
        res.setHeader('Retry-After', 1);
        return res.status(429).json({
            error: '请求过多',
            message: `最多只能同时进行 ${maxConcurrentStreams} 个对话流。`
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
