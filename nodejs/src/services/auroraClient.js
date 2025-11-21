/**
 * Aurora Platform Client
 * Handles OAuth2 authentication and /api/service billing calls
 */
import fetch from 'node-fetch';
import configService from './configService.js';
import db from '../db/client.js';

class AuroraClient {
    /**
     * Get authorization URL for OAuth2 flow
     */
    getAuthorizationUrl(state) {
        const config = configService.getAuroraConfig();
        if (!config.base_url || !config.client_id || !config.redirect_uri) {
            throw new Error('Aurora OAuth2 not configured');
        }

        const params = new URLSearchParams({
            response_type: 'code',
            client_id: config.client_id,
            redirect_uri: config.redirect_uri,
            state: state,
            scope: 'openid profile email'
        });

        return `${config.base_url}/oauth2/authorize?${params.toString()}`;
    }

    /**
     * Exchange authorization code for access token
     */
    async exchangeCodeForToken(code) {
        const config = configService.getAuroraConfig();

        const response = await fetch(`${config.base_url}/oauth2/token`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
                grant_type: 'authorization_code',
                code: code,
                client_id: config.client_id,
                client_secret: config.client_secret,
                redirect_uri: config.redirect_uri
            })
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Token exchange failed: ${error}`);
        }

        return await response.json();
    }

    /**
     * Refresh access token
     */
    async refreshToken(refreshToken) {
        const config = configService.getAuroraConfig();

        const response = await fetch(`${config.base_url}/oauth2/token`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
                grant_type: 'refresh_token',
                refresh_token: refreshToken,
                client_id: config.client_id,
                client_secret: config.client_secret
            })
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Token refresh failed: ${error}`);
        }

        return await response.json();
    }

    /**
     * Get user info from Aurora
     */
    async getUserInfo(accessToken) {
        const config = configService.getAuroraConfig();

        const response = await fetch(`${config.base_url}/oauth2/userinfo`, {
            headers: {
                'Authorization': `Bearer ${accessToken}`
            }
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Get userinfo failed: ${error}`);
        }

        return await response.json();
    }

    /**
     * Call Aurora /api/service for billing
     */
    async callServiceAPI(accessToken, payload) {
        const config = configService.getAuroraConfig();

        const requestBody = {
            service_key: config.service_key,
            payload: payload
        };

        const response = await fetch(`${config.base_url}/api/service`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        const responseBody = await response.text();
        let responseJson;
        try {
            responseJson = JSON.parse(responseBody);
        } catch {
            responseJson = { raw: responseBody };
        }

        return {
            status: response.status,
            ok: response.ok,
            body: responseJson,
            headers: Object.fromEntries(response.headers.entries())
        };
    }

    /**
     * Logout from Aurora
     */
    async logout(accessToken) {
        const config = configService.getAuroraConfig();

        try {
            await fetch(`${config.base_url}/oauth2/logout`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${accessToken}`
                }
            });
        } catch (error) {
            console.error('Aurora logout error:', error);
        }
    }

    /**
     * Store OAuth tokens for user
     */
    storeTokens(userId, tokenData) {
        const expiresAt = tokenData.expires_in
            ? new Date(Date.now() + tokenData.expires_in * 1000).toISOString()
            : null;

        const stmt = db.prepare(`
            INSERT INTO oauth_tokens (user_id, access_token, refresh_token, token_type, expires_at, updated_at)
            VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                access_token = excluded.access_token,
                refresh_token = excluded.refresh_token,
                token_type = excluded.token_type,
                expires_at = excluded.expires_at,
                updated_at = CURRENT_TIMESTAMP
        `);

        stmt.run(
            userId,
            tokenData.access_token,
            tokenData.refresh_token || null,
            tokenData.token_type || 'Bearer',
            expiresAt
        );
    }

    /**
     * Get stored tokens for user
     */
    getStoredTokens(userId) {
        const stmt = db.prepare(`
            SELECT access_token, refresh_token, token_type, expires_at
            FROM oauth_tokens
            WHERE user_id = ?
        `);
        return stmt.get(userId);
    }

    /**
     * Get valid access token for user (refresh if needed)
     */
    async getValidAccessToken(userId) {
        const tokens = this.getStoredTokens(userId);
        if (!tokens) {
            throw new Error('No tokens found for user');
        }

        // Check if token is expired
        if (tokens.expires_at) {
            const expiresAt = new Date(tokens.expires_at);
            const now = new Date();

            // Refresh if expired or expiring in next 5 minutes
            if (expiresAt <= new Date(now.getTime() + 5 * 60 * 1000)) {
                if (!tokens.refresh_token) {
                    throw new Error('Token expired and no refresh token available');
                }

                // Refresh token
                const newTokens = await this.refreshToken(tokens.refresh_token);
                this.storeTokens(userId, newTokens);
                return newTokens.access_token;
            }
        }

        return tokens.access_token;
    }

    /**
     * Delete tokens for user
     */
    deleteTokens(userId) {
        db.prepare('DELETE FROM oauth_tokens WHERE user_id = ?').run(userId);
    }
}

export default new AuroraClient();
