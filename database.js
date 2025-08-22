const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

class Database {
    constructor(dbPath) {
        // Create data directory if it doesn't exist
        const dataDir = path.dirname(dbPath);
        if (!fs.existsSync(dataDir)) {
            fs.mkdirSync(dataDir, { recursive: true });
        }
        
        this.db = new sqlite3.Database(dbPath);
        this.init();
    }

    init() {
        this.db.serialize(() => {
            // Create authorized_users table
            this.db.run(`
                CREATE TABLE IF NOT EXISTS authorized_users (
                    user_id TEXT PRIMARY KEY,
                    username TEXT NOT NULL,
                    access_token TEXT NOT NULL,
                    refresh_token TEXT,
                    expires_at INTEGER,
                    authorized_at INTEGER DEFAULT (strftime('%s', 'now')),
                    last_used INTEGER DEFAULT (strftime('%s', 'now'))
                )
            `);

            // Create auto_join_settings table
            this.db.run(`
                CREATE TABLE IF NOT EXISTS auto_join_settings (
                    user_id TEXT PRIMARY KEY,
                    auto_join_enabled BOOLEAN DEFAULT 1,
                    notification_enabled BOOLEAN DEFAULT 1,
                    created_at INTEGER DEFAULT (strftime('%s', 'now'))
                )
            `);

            // Create join_history table
            this.db.run(`
                CREATE TABLE IF NOT EXISTS join_history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id TEXT NOT NULL,
                    guild_id TEXT NOT NULL,
                    guild_name TEXT NOT NULL,
                    joined_at INTEGER DEFAULT (strftime('%s', 'now')),
                    success BOOLEAN DEFAULT 1,
                    error_message TEXT
                )
            `);
        });
    }

    // Add or update authorized user
    async addAuthorizedUser(userId, username, accessToken, refreshToken, expiresAt) {
        return new Promise((resolve, reject) => {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO authorized_users 
                (user_id, username, access_token, refresh_token, expires_at, last_used) 
                VALUES (?, ?, ?, ?, ?, strftime('%s', 'now'))
            `);
            
            stmt.run([userId, username, accessToken, refreshToken, expiresAt], function(err) {
                if (err) reject(err);
                else resolve(this.lastID);
            });
            
            stmt.finalize();
        });
    }

    // Get authorized user
    async getAuthorizedUser(userId) {
        return new Promise((resolve, reject) => {
            this.db.get(
                'SELECT * FROM authorized_users WHERE user_id = ?',
                [userId],
                (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                }
            );
        });
    }

    // Get all authorized users
    async getAllAuthorizedUsers() {
        return new Promise((resolve, reject) => {
            this.db.all(
                'SELECT * FROM authorized_users WHERE expires_at > strftime("%s", "now")',
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }

    // Remove authorized user
    async removeAuthorizedUser(userId) {
        return new Promise((resolve, reject) => {
            this.db.run(
                'DELETE FROM authorized_users WHERE user_id = ?',
                [userId],
                function(err) {
                    if (err) reject(err);
                    else resolve(this.changes);
                }
            );
        });
    }

    // Update user's auto-join settings
    async updateAutoJoinSettings(userId, autoJoinEnabled, notificationEnabled) {
        return new Promise((resolve, reject) => {
            const stmt = this.db.prepare(`
                INSERT OR REPLACE INTO auto_join_settings 
                (user_id, auto_join_enabled, notification_enabled) 
                VALUES (?, ?, ?)
            `);
            
            stmt.run([userId, autoJoinEnabled ? 1 : 0, notificationEnabled ? 1 : 0], function(err) {
                if (err) reject(err);
                else resolve(this.lastID);
            });
            
            stmt.finalize();
        });
    }

    // Get user's auto-join settings
    async getAutoJoinSettings(userId) {
        return new Promise((resolve, reject) => {
            this.db.get(
                'SELECT * FROM auto_join_settings WHERE user_id = ?',
                [userId],
                (err, row) => {
                    if (err) reject(err);
                    else resolve(row);
                }
            );
        });
    }

    // Log join attempt
    async logJoinAttempt(userId, guildId, guildName, success, errorMessage = null) {
        return new Promise((resolve, reject) => {
            const stmt = this.db.prepare(`
                INSERT INTO join_history 
                (user_id, guild_id, guild_name, success, error_message) 
                VALUES (?, ?, ?, ?, ?)
            `);
            
            stmt.run([userId, guildId, guildName, success ? 1 : 0, errorMessage], function(err) {
                if (err) reject(err);
                else resolve(this.lastID);
            });
            
            stmt.finalize();
        });
    }

    // Get join history for a user
    async getJoinHistory(userId, limit = 10) {
        return new Promise((resolve, reject) => {
            this.db.all(
                'SELECT * FROM join_history WHERE user_id = ? ORDER BY joined_at DESC LIMIT ?',
                [userId, limit],
                (err, rows) => {
                    if (err) reject(err);
                    else resolve(rows);
                }
            );
        });
    }

    // Update last used timestamp
    async updateLastUsed(userId) {
        return new Promise((resolve, reject) => {
            this.db.run(
                'UPDATE authorized_users SET last_used = strftime("%s", "now") WHERE user_id = ?',
                [userId],
                function(err) {
                    if (err) reject(err);
                    else resolve(this.changes);
                }
            );
        });
    }

    // Close database connection
    close() {
        this.db.close();
    }
}

module.exports = Database;
