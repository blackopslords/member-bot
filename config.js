require('dotenv').config();

module.exports = {
    // Discord Bot Configuration
    botToken: process.env.BOT_TOKEN || "YOUR_BOT_TOKEN_HERE",
    clientId: process.env.CLIENT_ID || "YOUR_CLIENT_ID_HERE",
    clientSecret: process.env.CLIENT_SECRET || "YOUR_CLIENT_SECRET_HERE",
    
    // OAuth2 Configuration
    redirectUri: process.env.REDIRECT_URI || "http://localhost:3000/auth/callback",
    scopes: ['identify', 'guilds.join'],
    
    // Bot Prefix
    prefix: "!",
    
    // Database Configuration
    database: {
        path: "./data/authorized_users.db"
    },
    
    // Web Server Configuration
    port: process.env.PORT || 3000,
    
    // OAuth2 Scopes for joining servers
    oauthScopes: ['identify', 'guilds.join'],
    
    // Permissions needed for the bot to add users to servers
    botPermissions: [
        'MANAGE_GUILD',
        'CREATE_INSTANT_INVITE',
        'MANAGE_ROLES'
    ]
};
