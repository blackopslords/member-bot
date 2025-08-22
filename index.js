const { Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, SlashCommandBuilder, REST, Routes } = require('discord.js');
const Database = require('./database');
const OAuth2Handler = require('./oauth');
const config = require('./config');

// Create Discord client with necessary intents
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages
    ]
});

// Initialize database and OAuth handler
const db = new Database(config.database.path);
const oauth = new OAuth2Handler();

// Slash Commands
const commands = [
    new SlashCommandBuilder()
        .setName('authorize')
        .setDescription('🔐 Authorize the bot to add you to new servers'),
    new SlashCommandBuilder()
        .setName('status')
        .setDescription('📊 Check your authorization status'),
    new SlashCommandBuilder()
        .setName('autojoin')
        .setDescription('⚙️ Configure auto-join settings')
        .addStringOption(option =>
            option.setName('setting')
                .setDescription('Which setting to configure')
                .setRequired(true)
                .addChoices(
                    { name: 'Auto-Join', value: 'autojoin' },
                    { name: 'Notifications', value: 'notifications' }
                ))
        .addStringOption(option =>
            option.setName('value')
                .setDescription('Enable or disable')
                .setRequired(true)
                .addChoices(
                    { name: 'Enable', value: 'on' },
                    { name: 'Disable', value: 'off' }
                )),
    new SlashCommandBuilder()
        .setName('revoke')
        .setDescription('❌ Revoke your authorization'),
    new SlashCommandBuilder()
        .setName('joinall')
        .setDescription('🔄 Add all authorized users to current server (Admin only)'),
    new SlashCommandBuilder()
        .setName('help')
        .setDescription('❓ Show help information')
];

// Register slash commands
async function registerCommands() {
    try {
        const rest = new REST({ version: '10' }).setToken(config.botToken);
        console.log('🔄 Registering slash commands...');
        
        await rest.put(
            Routes.applicationCommands(config.clientId),
            { body: commands }
        );
        
        console.log('✅ Slash commands registered successfully!');
    } catch (error) {
        console.error('❌ Error registering slash commands:', error);
    }
}

// Bot ready event
client.once('ready', async () => {
    console.log(`🤖 Bot is ready! Logged in as ${client.user.tag}`);
    console.log(`📊 Serving ${client.guilds.cache.size} guilds`);
    
    // Register slash commands
    await registerCommands();
});

// Slash command handler
client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    const { commandName } = interaction;

    switch (commandName) {
        case 'authorize':
            await handleAuthorizeCommand(interaction);
            break;
            
        case 'status':
            await handleStatusCommand(interaction);
            break;
            
        case 'revoke':
            await handleRevokeCommand(interaction);
            break;
            
        case 'autojoin':
            const setting = interaction.options.getString('setting');
            const value = interaction.options.getString('value');
            await handleAutoJoinCommand(interaction, [setting, value]);
            break;
            
        case 'joinall':
            await handleJoinAllCommand(interaction);
            break;
            
        case 'help':
            await handleHelpCommand(interaction);
            break;
    }
});

// Message command handler (for backward compatibility)
client.on('messageCreate', async (message) => {
    if (message.author.bot) return;
    if (!message.content.startsWith(config.prefix)) return;

    const args = message.content.slice(config.prefix.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    switch (command) {
        case 'authorize':
            await handleAuthorizeCommand(message);
            break;
            
        case 'status':
            await handleStatusCommand(message);
            break;
            
        case 'revoke':
            await handleRevokeCommand(message);
            break;
            
        case 'autojoin':
            await handleAutoJoinCommand(message, args);
            break;
            
        case 'joinall':
            await handleJoinAllCommand(message);
            break;
            
        case 'help':
            await handleHelpCommand(message);
            break;
            
        default:
            // Handle other commands here
            break;
    }
});

// Handle authorize command
async function handleAuthorizeCommand(interaction) {
    const authUrl = oauth.generateAuthUrl();
    
    const embed = new EmbedBuilder()
        .setTitle('🔐 Discord Authorization Required')
        .setDescription('To enable auto-join functionality, you need to authorize this bot to add you to servers.')
        .addFields(
            { name: 'What this does:', value: '• Allows the bot to add you to new servers\n• You\'ll be automatically joined when new servers are created\n• You can revoke this permission anytime' },
            { name: 'Privacy:', value: 'Your data is stored securely and only used for auto-join functionality.' }
        )
        .setColor('#7289DA')
        .setFooter({ text: 'Click the button below to authorize' });

    const row = new ActionRowBuilder()
        .addComponents(
            new ButtonBuilder()
                .setLabel('🔐 Authorize with Discord')
                .setStyle(ButtonStyle.Link)
                .setURL(authUrl)
        );

    if (interaction.isChatInputCommand()) {
        await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
    } else {
        await interaction.reply({ embeds: [embed], components: [row] });
    }
}

// Handle status command
async function handleStatusCommand(message) {
    const user = await db.getAuthorizedUser(message.author.id);
    const settings = await db.getAutoJoinSettings(message.author.id);

    const embed = new EmbedBuilder()
        .setTitle('📊 Authorization Status')
        .setColor(user ? '#27AE60' : '#E74C3C');

    if (user) {
        const expiresAt = new Date(user.expires_at * 1000);
        const isExpired = Date.now() > user.expires_at * 1000;
        
        embed.addFields(
            { name: 'Status', value: isExpired ? '❌ Expired' : '✅ Active', inline: true },
            { name: 'Username', value: user.username, inline: true },
            { name: 'Auto-Join', value: settings?.auto_join_enabled ? '✅ Enabled' : '❌ Disabled', inline: true },
            { name: 'Notifications', value: settings?.notification_enabled ? '✅ Enabled' : '❌ Disabled', inline: true },
            { name: 'Expires', value: isExpired ? 'Expired' : expiresAt.toLocaleDateString(), inline: true },
            { name: 'Last Used', value: new Date(user.last_used * 1000).toLocaleDateString(), inline: true }
        );

        if (isExpired) {
            embed.setDescription('⚠️ Your authorization has expired. Please re-authorize to continue using auto-join.');
        }
    } else {
        embed.setDescription('❌ You are not authorized. Use `!authorize` to enable auto-join functionality.');
    }

    await message.reply({ embeds: [embed] });
}

// Handle revoke command
async function handleRevokeCommand(message) {
    const user = await db.getAuthorizedUser(message.author.id);
    
    if (!user) {
        return message.reply('❌ You are not authorized. Nothing to revoke.');
    }

    try {
        // Revoke the token
        await oauth.revokeToken(user.access_token);
        
        // Remove from database
        await db.removeAuthorizedUser(message.author.id);
        
        const embed = new EmbedBuilder()
            .setTitle('✅ Authorization Revoked')
            .setDescription('Your authorization has been successfully revoked. You will no longer be automatically added to new servers.')
            .setColor('#27AE60');
            
        await message.reply({ embeds: [embed] });
    } catch (error) {
        console.error('Error revoking authorization:', error);
        await message.reply('❌ An error occurred while revoking your authorization.');
    }
}

// Handle auto-join settings command
async function handleAutoJoinCommand(message, args) {
    const user = await db.getAuthorizedUser(message.author.id);
    
    if (!user) {
        return message.reply('❌ You need to authorize first. Use `!authorize` to get started.');
    }

    const setting = args[0]?.toLowerCase();
    const value = args[1]?.toLowerCase();

    if (!setting || !value) {
        const settings = await db.getAutoJoinSettings(message.author.id);
        
        const embed = new EmbedBuilder()
            .setTitle('⚙️ Auto-Join Settings')
            .setDescription('Current settings:')
            .addFields(
                { name: 'Auto-Join', value: settings?.auto_join_enabled ? '✅ Enabled' : '❌ Disabled' },
                { name: 'Notifications', value: settings?.notification_enabled ? '✅ Enabled' : '❌ Disabled' }
            )
            .setFooter({ text: 'Use !autojoin <setting> <on/off> to change settings' });
            
        return message.reply({ embeds: [embed] });
    }

    const validSettings = ['autojoin', 'notifications'];
    const validValues = ['on', 'off', 'true', 'false', '1', '0'];

    if (!validSettings.includes(setting)) {
        return message.reply('❌ Invalid setting. Valid settings: `autojoin`, `notifications`');
    }

    if (!validValues.includes(value)) {
        return message.reply('❌ Invalid value. Use `on` or `off`');
    }

    const boolValue = ['on', 'true', '1'].includes(value);
    const currentSettings = await db.getAutoJoinSettings(message.author.id) || { auto_join_enabled: true, notification_enabled: true };
    
    const newSettings = {
        auto_join_enabled: setting === 'autojoin' ? boolValue : currentSettings.auto_join_enabled,
        notification_enabled: setting === 'notifications' ? boolValue : currentSettings.notification_enabled
    };

    await db.updateAutoJoinSettings(message.author.id, newSettings.auto_join_enabled, newSettings.notification_enabled);

    const embed = new EmbedBuilder()
        .setTitle('✅ Settings Updated')
        .setDescription(`${setting} has been ${boolValue ? 'enabled' : 'disabled'}.`)
        .setColor('#27AE60');
        
    await message.reply({ embeds: [embed] });
}

// Handle join all command (for server owners/admins)
async function handleJoinAllCommand(message) {
    // Check if user has permission to manage guild
    if (!message.member.permissions.has('MANAGE_GUILD')) {
        return message.reply('❌ You need the "Manage Server" permission to use this command.');
    }

    const authorizedUsers = await db.getAllAuthorizedUsers();
    
    if (authorizedUsers.length === 0) {
        return message.reply('❌ No users have authorized the bot for auto-join.');
    }

    const embed = new EmbedBuilder()
        .setTitle('🔄 Adding Authorized Users')
        .setDescription(`Attempting to add ${authorizedUsers.length} authorized users to this server...`)
        .setColor('#F39C12');
        
    const statusMessage = await message.reply({ embeds: [embed] });

    let successCount = 0;
    let failCount = 0;
    const results = [];

    for (const user of authorizedUsers) {
        try {
            // Check if user is already in the guild
            const member = await message.guild.members.fetch(user.user_id).catch(() => null);
            if (member) {
                results.push(`✅ ${user.username} - Already in server`);
                continue;
            }

            // Check if token is still valid
            const isValid = await oauth.validateToken(user.access_token);
            if (!isValid) {
                results.push(`❌ ${user.username} - Token expired`);
                failCount++;
                continue;
            }

            // Add user to guild
            await oauth.addUserToGuild(user.access_token, message.guild.id, user.user_id);
            
            // Log the successful join
            await db.logJoinAttempt(user.user_id, message.guild.id, message.guild.name, true);
            await db.updateLastUsed(user.user_id);
            
            results.push(`✅ ${user.username} - Added successfully`);
            successCount++;
            
            // Send notification to user if enabled
            const settings = await db.getAutoJoinSettings(user.user_id);
            if (settings?.notification_enabled) {
                try {
                    const dmEmbed = new EmbedBuilder()
                        .setTitle('🤖 Auto-Join Notification')
                        .setDescription(`You have been automatically added to **${message.guild.name}**`)
                        .setColor('#27AE60')
                        .setTimestamp();
                        
                    await client.users.send(user.user_id, { embeds: [dmEmbed] });
                } catch (dmError) {
                    console.log(`Could not send DM to ${user.username}: ${dmError.message}`);
                }
            }
            
        } catch (error) {
            console.error(`Error adding ${user.username} to guild:`, error);
            await db.logJoinAttempt(user.user_id, message.guild.id, message.guild.name, false, error.message);
            results.push(`❌ ${user.username} - ${error.message}`);
            failCount++;
        }
    }

    // Update status message with results
    const resultEmbed = new EmbedBuilder()
        .setTitle('📊 Join Results')
        .setDescription(`**Success:** ${successCount} | **Failed:** ${failCount}`)
        .addFields(
            { name: 'Results', value: results.slice(0, 10).join('\n') + (results.length > 10 ? '\n...' : '') }
        )
        .setColor(successCount > 0 ? '#27AE60' : '#E74C3C')
        .setTimestamp();
        
    await statusMessage.edit({ embeds: [resultEmbed] });
}

// Handle help command
async function handleHelpCommand(message) {
    const embed = new EmbedBuilder()
        .setTitle('🤖 Discord Auto-Join Bot Help')
        .setDescription('This bot allows you to automatically join new servers when they are created.')
        .addFields(
            { name: '🔐 !authorize', value: 'Start the authorization process to enable auto-join', inline: false },
            { name: '📊 !status', value: 'Check your current authorization status and settings', inline: false },
            { name: '⚙️ !autojoin <setting> <on/off>', value: 'Configure auto-join settings (autojoin/notifications)', inline: false },
            { name: '❌ !revoke', value: 'Revoke your authorization and disable auto-join', inline: false },
            { name: '🔄 !joinall', value: 'Add all authorized users to current server (Admin only)', inline: false },
            { name: '❓ !help', value: 'Show this help message', inline: false }
        )
        .setColor('#7289DA')
        .setFooter({ text: 'Make sure to authorize first to use auto-join features' });
        
    await message.reply({ embeds: [embed] });
}

// Guild create event - auto-add authorized users to new servers
client.on('guildCreate', async (guild) => {
    console.log(`🎉 Bot joined new guild: ${guild.name} (${guild.id})`);
    
    // Get all authorized users
    const authorizedUsers = await db.getAllAuthorizedUsers();
    
    if (authorizedUsers.length === 0) {
        console.log('No authorized users to add to new guild');
        return;
    }

    console.log(`Attempting to add ${authorizedUsers.length} authorized users to ${guild.name}`);

    let successCount = 0;
    let failCount = 0;

    for (const user of authorizedUsers) {
        try {
            // Check if user is already in the guild
            const member = await guild.members.fetch(user.user_id).catch(() => null);
            if (member) {
                console.log(`${user.username} is already in ${guild.name}`);
                continue;
            }

            // Check if token is still valid
            const isValid = await oauth.validateToken(user.access_token);
            if (!isValid) {
                console.log(`${user.username}'s token is expired`);
                failCount++;
                continue;
            }

            // Check user's auto-join settings
            const settings = await db.getAutoJoinSettings(user.user_id);
            if (!settings?.auto_join_enabled) {
                console.log(`${user.username} has auto-join disabled`);
                continue;
            }

            // Add user to guild
            await oauth.addUserToGuild(user.access_token, guild.id, user.user_id);
            
            // Log the successful join
            await db.logJoinAttempt(user.user_id, guild.id, guild.name, true);
            await db.updateLastUsed(user.user_id);
            
            console.log(`✅ Added ${user.username} to ${guild.name}`);
            successCount++;
            
            // Send notification to user if enabled
            if (settings?.notification_enabled) {
                try {
                    const dmEmbed = new EmbedBuilder()
                        .setTitle('🤖 Auto-Join Notification')
                        .setDescription(`You have been automatically added to **${guild.name}**`)
                        .setColor('#27AE60')
                        .setTimestamp();
                        
                    await client.users.send(user.user_id, { embeds: [dmEmbed] });
                } catch (dmError) {
                    console.log(`Could not send DM to ${user.username}: ${dmError.message}`);
                }
            }
            
        } catch (error) {
            console.error(`Error adding ${user.username} to ${guild.name}:`, error);
            await db.logJoinAttempt(user.user_id, guild.id, guild.name, false, error.message);
            failCount++;
        }
    }

    console.log(`📊 Auto-join results for ${guild.name}: ${successCount} success, ${failCount} failed`);
});

// Error handling
client.on('error', (error) => {
    console.error('Discord client error:', error);
});

process.on('unhandledRejection', (error) => {
    console.error('Unhandled promise rejection:', error);
});

// Start the bot
client.login(config.botToken);
