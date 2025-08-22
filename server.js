const express = require('express');
const cors = require('cors');
const path = require('path');
const OAuth2Handler = require('./oauth');
const Database = require('./database');
const config = require('./config');

class OAuthServer {
    constructor() {
        this.app = express();
        this.oauth = new OAuth2Handler();
        this.db = new Database(config.database.path);
        
        this.setupMiddleware();
        this.setupRoutes();
    }

    setupMiddleware() {
        this.app.use(cors());
        this.app.use(express.json());
        this.app.use(express.urlencoded({ extended: true }));
        this.app.use(express.static(path.join(__dirname, 'public')));
    }

    setupRoutes() {
        // Home page with authorization link
        this.app.get('/', (req, res) => {
            const authUrl = this.oauth.generateAuthUrl();
            res.send(`
                <!DOCTYPE html>
                <html lang="en">
                <head>
                    <meta charset="UTF-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1.0">
                    <title>Discord OAuth2 Authorization</title>
                    <style>
                        body {
                            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                            margin: 0;
                            padding: 0;
                            min-height: 100vh;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                        }
                        .container {
                            background: white;
                            padding: 2rem;
                            border-radius: 15px;
                            box-shadow: 0 10px 30px rgba(0,0,0,0.2);
                            text-align: center;
                            max-width: 500px;
                            width: 90%;
                        }
                        h1 {
                            color: #333;
                            margin-bottom: 1rem;
                        }
                        p {
                            color: #666;
                            line-height: 1.6;
                            margin-bottom: 2rem;
                        }
                        .auth-button {
                            background: #7289da;
                            color: white;
                            padding: 12px 24px;
                            border: none;
                            border-radius: 8px;
                            font-size: 16px;
                            cursor: pointer;
                            text-decoration: none;
                            display: inline-block;
                            transition: background 0.3s ease;
                        }
                        .auth-button:hover {
                            background: #5b6eae;
                        }
                        .info {
                            background: #f8f9fa;
                            padding: 1rem;
                            border-radius: 8px;
                            margin-top: 1rem;
                            font-size: 14px;
                            color: #666;
                        }
                    </style>
                </head>
                <body>
                    <div class="container">
                        <h1>🤖 Discord Auto-Join Authorization</h1>
                        <p>
                            Authorize this bot to automatically add you to new servers in the future. 
                            This allows the bot to join you to new servers without manual invitation.
                        </p>
                        <a href="${authUrl}" class="auth-button">
                            🔐 Authorize with Discord
                        </a>
                        <div class="info">
                            <strong>What this does:</strong><br>
                            • Allows the bot to add you to new servers<br>
                            • You'll be automatically joined when new servers are created<br>
                            • You can revoke this permission anytime
                        </div>
                    </div>
                </body>
                </html>
            `);
        });

        // OAuth2 callback handler
        this.app.get('/auth/callback', async (req, res) => {
            const { code, state, error } = req.query;

            if (error) {
                return res.send(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Authorization Failed</title>
                        <style>
                            body { font-family: Arial, sans-serif; text-align: center; padding: 50px; }
                            .error { color: #e74c3c; }
                        </style>
                    </head>
                    <body>
                        <h1 class="error">❌ Authorization Failed</h1>
                        <p>Error: ${error}</p>
                        <a href="/">Try Again</a>
                    </body>
                    </html>
                `);
            }

            if (!code) {
                return res.send(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Authorization Failed</title>
                        <style>
                            body { font-family: Arial, sans-serif; text-align: center; padding: 50px; }
                            .error { color: #e74c3c; }
                        </style>
                    </head>
                    <body>
                        <h1 class="error">❌ Authorization Failed</h1>
                        <p>No authorization code received.</p>
                        <a href="/">Try Again</a>
                    </body>
                    </html>
                `);
            }

            try {
                // Exchange code for token
                const tokenData = await this.oauth.exchangeCodeForToken(code);
                
                // Get user information
                const userInfo = await this.oauth.getUserInfo(tokenData.access_token);
                
                // Calculate expiration time
                const expiresAt = Math.floor(Date.now() / 1000) + tokenData.expires_in;
                
                // Save to database
                await this.db.addAuthorizedUser(
                    userInfo.id,
                    userInfo.username,
                    tokenData.access_token,
                    tokenData.refresh_token,
                    expiresAt
                );

                // Set default auto-join settings
                await this.db.updateAutoJoinSettings(userInfo.id, true, true);

                res.send(`
                    <!DOCTYPE html>
                    <html lang="en">
                    <head>
                        <meta charset="UTF-8">
                        <meta name="viewport" content="width=device-width, initial-scale=1.0">
                        <title>Authorization Successful</title>
                        <style>
                            body {
                                font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                                margin: 0;
                                padding: 0;
                                min-height: 100vh;
                                display: flex;
                                align-items: center;
                                justify-content: center;
                            }
                            .container {
                                background: white;
                                padding: 2rem;
                                border-radius: 15px;
                                box-shadow: 0 10px 30px rgba(0,0,0,0.2);
                                text-align: center;
                                max-width: 500px;
                                width: 90%;
                            }
                            .success {
                                color: #27ae60;
                                font-size: 48px;
                                margin-bottom: 1rem;
                            }
                            h1 {
                                color: #333;
                                margin-bottom: 1rem;
                            }
                            p {
                                color: #666;
                                line-height: 1.6;
                                margin-bottom: 1rem;
                            }
                            .user-info {
                                background: #f8f9fa;
                                padding: 1rem;
                                border-radius: 8px;
                                margin: 1rem 0;
                            }
                            .close-button {
                                background: #27ae60;
                                color: white;
                                padding: 10px 20px;
                                border: none;
                                border-radius: 5px;
                                cursor: pointer;
                                font-size: 14px;
                            }
                        </style>
                    </head>
                    <body>
                        <div class="container">
                            <div class="success">✅</div>
                            <h1>Authorization Successful!</h1>
                            <p>You have successfully authorized the bot to add you to new servers.</p>
                            <div class="user-info">
                                <strong>Username:</strong> ${userInfo.username}#${userInfo.discriminator}<br>
                                <strong>User ID:</strong> ${userInfo.id}
                            </div>
                            <p>You can now close this window. The bot will automatically add you to new servers when they are created.</p>
                            <button class="close-button" onclick="window.close()">Close Window</button>
                        </div>
                    </body>
                    </html>
                `);

            } catch (error) {
                console.error('OAuth callback error:', error);
                res.send(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                        <title>Authorization Error</title>
                        <style>
                            body { font-family: Arial, sans-serif; text-align: center; padding: 50px; }
                            .error { color: #e74c3c; }
                        </style>
                    </head>
                    <body>
                        <h1 class="error">❌ Authorization Error</h1>
                        <p>An error occurred during authorization: ${error.message}</p>
                        <a href="/">Try Again</a>
                    </body>
                    </html>
                `);
            }
        });

        // API endpoint to get authorization status
        this.app.get('/api/status/:userId', async (req, res) => {
            try {
                const { userId } = req.params;
                const user = await this.db.getAuthorizedUser(userId);
                const settings = await this.db.getAutoJoinSettings(userId);
                
                res.json({
                    authorized: !!user,
                    settings: settings || { auto_join_enabled: false, notification_enabled: false },
                    expiresAt: user ? user.expires_at : null
                });
            } catch (error) {
                res.status(500).json({ error: error.message });
            }
        });

        // API endpoint to revoke authorization
        this.app.post('/api/revoke/:userId', async (req, res) => {
            try {
                const { userId } = req.params;
                const user = await this.db.getAuthorizedUser(userId);
                
                if (user) {
                    // Revoke the token
                    await this.oauth.revokeToken(user.access_token);
                    
                    // Remove from database
                    await this.db.removeAuthorizedUser(userId);
                    
                    res.json({ success: true, message: 'Authorization revoked successfully' });
                } else {
                    res.status(404).json({ error: 'User not found' });
                }
            } catch (error) {
                res.status(500).json({ error: error.message });
            }
        });

        // API endpoint to update auto-join settings
        this.app.post('/api/settings/:userId', async (req, res) => {
            try {
                const { userId } = req.params;
                const { autoJoinEnabled, notificationEnabled } = req.body;
                
                await this.db.updateAutoJoinSettings(userId, autoJoinEnabled, notificationEnabled);
                
                res.json({ success: true, message: 'Settings updated successfully' });
            } catch (error) {
                res.status(500).json({ error: error.message });
            }
        });
    }

    start() {
        this.app.listen(config.port, () => {
            console.log(`🚀 OAuth server running on http://localhost:${config.port}`);
            console.log(`🔗 Authorization URL: ${this.oauth.generateAuthUrl()}`);
        });
    }
}

module.exports = OAuthServer;
