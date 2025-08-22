const OAuthServer = require('./server');

// Start the OAuth server
const server = new OAuthServer();
server.start();

console.log('🚀 Starting OAuth2 server...');
console.log('📝 Make sure to:');
console.log('   1. Set up your Discord application in the Developer Portal');
console.log('   2. Configure your .env file with bot credentials');
console.log('   3. Set the redirect URI to: http://localhost:3000/auth/callback');
console.log('   4. Add the required OAuth2 scopes: identify, guilds.join');
console.log('');
console.log('🔗 Users can authorize at: http://localhost:3000');
