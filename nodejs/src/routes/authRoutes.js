/**
 * Authentication Routes
 * Handles both local admin login and Aurora OAuth2 flow
 */
import express from 'express';
import { nanoid } from 'nanoid';
import userService from '../services/userService.js';
import auroraClient from '../services/auroraClient.js';
import configService from '../services/configService.js';

const router = express.Router();

// Store OAuth states temporarily (in production, use Redis)
const oauthStates = new Map();

// Clean up old states every 10 minutes
setInterval(() => {
    const now = Date.now();
    for (const [state, data] of oauthStates.entries()) {
        if (now - data.timestamp > 10 * 60 * 1000) {
            oauthStates.delete(state);
        }
    }
}, 10 * 60 * 1000);

/**
 * POST /auth/admin/login
 * Admin local login
 */
router.post('/admin/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                error: 'Bad Request',
                message: 'Email and password are required'
            });
        }

        const user = userService.findByEmail(email);

        if (!user || !user.is_admin) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Invalid credentials'
            });
        }

        const isValid = await userService.verifyPassword(user, password);

        if (!isValid) {
            return res.status(401).json({
                error: 'Unauthorized',
                message: 'Invalid credentials'
            });
        }

        // Check if user has Aurora OAuth linked
        if (user.aurora_user_id) {
            return res.status(403).json({
                error: 'OAuth Required',
                message: 'This account is linked to Aurora OAuth2. Please use OAuth2 login.',
                aurora_linked: true
            });
        }

        // Create session
        req.session.userId = user.id;
        req.session.isAdmin = true;

        res.json({
            success: true,
            user: {
                id: user.id,
                email: user.email,
                is_admin: user.is_admin,
                aurora_linked: !!user.aurora_user_id
            }
        });
    } catch (error) {
        console.error('Admin login error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: 'Login failed'
        });
    }
});

/**
 * GET /auth/login
 * Initiate Aurora OAuth2 flow
 */
router.get('/login', (req, res) => {
    try {
        if (!configService.isAuroraConfigured()) {
            return res.status(503).json({
                error: 'Service Unavailable',
                message: 'Aurora OAuth2 is not configured. Please configure it in admin panel first.'
            });
        }

        // Generate state for CSRF protection
        const state = nanoid();
        oauthStates.set(state, {
            timestamp: Date.now()
        });

        const authUrl = auroraClient.getAuthorizationUrl(state);
        res.redirect(authUrl);
    } catch (error) {
        console.error('OAuth login error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: error.message
        });
    }
});

/**
 * GET /auth/callback
 * Handle Aurora OAuth2 callback
 */
router.get('/callback', async (req, res) => {
    try {
        const { code, state, error, error_description } = req.query;

        // Check for OAuth errors
        if (error) {
            return res.redirect(`/?error=${encodeURIComponent(error)}&error_description=${encodeURIComponent(error_description || '')}`);
        }

        if (!code || !state) {
            return res.redirect('/?error=invalid_request');
        }

        // Verify state
        if (!oauthStates.has(state)) {
            return res.redirect('/?error=invalid_state');
        }
        oauthStates.delete(state);

        // Exchange code for token
        const tokenData = await auroraClient.exchangeCodeForToken(code);

        // Get user info
        const userInfo = await auroraClient.getUserInfo(tokenData.access_token);

        // Create or update user
        const user = await userService.createOrUpdateFromAurora(
            userInfo,
            userInfo.sub || userInfo.id
        );

        // Store OAuth tokens
        auroraClient.storeTokens(user.id, tokenData);

        // Create session
        req.session.userId = user.id;
        req.session.isAdmin = user.is_admin === 1;

        // Redirect to user interface
        res.redirect('/');
    } catch (error) {
        console.error('OAuth callback error:', error);
        res.redirect(`/?error=auth_failed&message=${encodeURIComponent(error.message)}`);
    }
});

/**
 * POST /auth/logout
 * Logout and optionally notify Aurora
 */
router.post('/logout', async (req, res) => {
    try {
        const userId = req.session?.userId;

        if (userId) {
            try {
                // Try to get access token and logout from Aurora
                const tokens = auroraClient.getStoredTokens(userId);
                if (tokens && tokens.access_token) {
                    await auroraClient.logout(tokens.access_token);
                }
            } catch (error) {
                console.error('Aurora logout error:', error);
            }
        }

        // Destroy session
        req.session.destroy((err) => {
            if (err) {
                console.error('Session destruction error:', err);
            }
            res.json({ success: true });
        });
    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({
            error: 'Internal Server Error',
            message: 'Logout failed'
        });
    }
});

/**
 * GET /auth/me
 * Get current user info
 */
router.get('/me', (req, res) => {
    if (!req.session || !req.session.userId) {
        return res.status(401).json({
            error: 'Unauthorized',
            message: 'Not logged in'
        });
    }

    const user = userService.findById(req.session.userId);

    if (!user) {
        return res.status(404).json({
            error: 'Not Found',
            message: 'User not found'
        });
    }

    res.json({
        id: user.id,
        email: user.email,
        is_admin: user.is_admin === 1,
        is_blocked: user.is_blocked === 1
    });
});

export default router;
