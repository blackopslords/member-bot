const axios = require('axios');
const config = require('./config');

class OAuth2Handler {
    constructor() {
        this.clientId = config.clientId;
        this.clientSecret = config.clientSecret;
        this.redirectUri = config.redirectUri;
        this.scopes = config.oauthScopes;
    }

    // Generate OAuth2 authorization URL
    generateAuthUrl(state = null) {
        const params = new URLSearchParams({
            client_id: this.clientId,
            redirect_uri: this.redirectUri,
            response_type: 'code',
            scope: this.scopes.join(' ')
        });

        if (state) {
            params.append('state', state);
        }

        return `https://discord.com/api/oauth2/authorize?${params.toString()}`;
    }

    // Exchange authorization code for access token
    async exchangeCodeForToken(code) {
        try {
            const response = await axios.post('https://discord.com/api/oauth2/token', {
                client_id: this.clientId,
                client_secret: this.clientSecret,
                grant_type: 'authorization_code',
                code: code,
                redirect_uri: this.redirectUri
            }, {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            });

            return {
                access_token: response.data.access_token,
                refresh_token: response.data.refresh_token,
                expires_in: response.data.expires_in,
                scope: response.data.scope
            };
        } catch (error) {
            console.error('Error exchanging code for token:', error.response?.data || error.message);
            throw new Error('Failed to exchange authorization code for token');
        }
    }

    // Refresh access token
    async refreshToken(refreshToken) {
        try {
            const response = await axios.post('https://discord.com/api/oauth2/token', {
                client_id: this.clientId,
                client_secret: this.clientSecret,
                grant_type: 'refresh_token',
                refresh_token: refreshToken
            }, {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            });

            return {
                access_token: response.data.access_token,
                refresh_token: response.data.refresh_token || refreshToken,
                expires_in: response.data.expires_in,
                scope: response.data.scope
            };
        } catch (error) {
            console.error('Error refreshing token:', error.response?.data || error.message);
            throw new Error('Failed to refresh access token');
        }
    }

    // Get user information using access token
    async getUserInfo(accessToken) {
        try {
            const response = await axios.get('https://discord.com/api/users/@me', {
                headers: {
                    'Authorization': `Bearer ${accessToken}`
                }
            });

            return response.data;
        } catch (error) {
            console.error('Error getting user info:', error.response?.data || error.message);
            throw new Error('Failed to get user information');
        }
    }

    // Get user's guilds (servers)
    async getUserGuilds(accessToken) {
        try {
            const response = await axios.get('https://discord.com/api/users/@me/guilds', {
                headers: {
                    'Authorization': `Bearer ${accessToken}`
                }
            });

            return response.data;
        } catch (error) {
            console.error('Error getting user guilds:', error.response?.data || error.message);
            throw new Error('Failed to get user guilds');
        }
    }

    // Add user to a guild (server)
    async addUserToGuild(accessToken, guildId, userId, roles = []) {
        try {
            const response = await axios.put(`https://discord.com/api/guilds/${guildId}/members/${userId}`, {
                access_token: accessToken,
                roles: roles
            }, {
                headers: {
                    'Authorization': `Bot ${config.botToken}`,
                    'Content-Type': 'application/json'
                }
            });

            return response.data;
        } catch (error) {
            console.error('Error adding user to guild:', error.response?.data || error.message);
            throw new Error(`Failed to add user to guild: ${error.response?.data?.message || error.message}`);
        }
    }

    // Check if token is valid
    async validateToken(accessToken) {
        try {
            await this.getUserInfo(accessToken);
            return true;
        } catch (error) {
            return false;
        }
    }

    // Revoke access token
    async revokeToken(token, tokenType = 'access_token') {
        try {
            await axios.post('https://discord.com/api/oauth2/token/revoke', {
                client_id: this.clientId,
                client_secret: this.clientSecret,
                token: token,
                token_type_hint: tokenType
            }, {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            });

            return true;
        } catch (error) {
            console.error('Error revoking token:', error.response?.data || error.message);
            return false;
        }
    }
}

module.exports = OAuth2Handler;
