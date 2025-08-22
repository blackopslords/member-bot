require('dotenv').config();

// Start OAuth2 callback server
require('./start-server');

// Start Discord bot
require('./index');
