/**
 * User Service
 * Manages user accounts and authentication
 */
import db from '../db/client.js';
import bcrypt from 'bcryptjs';

class UserService {
    /**
     * Find user by email
     */
    findByEmail(email) {
        return db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    }

    /**
     * Find user by ID
     */
    findById(id) {
        return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    }

    /**
     * Find user by Aurora user ID
     */
    findByAuroraUserId(auroraUserId) {
        return db.prepare('SELECT * FROM users WHERE aurora_user_id = ?').get(auroraUserId);
    }

    /**
     * Create a new user
     */
    async create(email, password, isAdmin = false, auroraUserId = null) {
        const passwordHash = password ? await bcrypt.hash(password, 10) : null;

        const stmt = db.prepare(`
            INSERT INTO users (email, password_hash, is_admin, aurora_user_id)
            VALUES (?, ?, ?, ?)
        `);

        const result = stmt.run(email, passwordHash, isAdmin ? 1 : 0, auroraUserId);
        return this.findById(result.lastInsertRowid);
    }

    /**
     * Verify password
     */
    async verifyPassword(user, password) {
        if (!user.password_hash) {
            return false;
        }
        return await bcrypt.compare(password, user.password_hash);
    }

    /**
     * Create or update user from Aurora OAuth
     */
    async createOrUpdateFromAurora(auroraUserInfo, auroraUserId) {
        // First check if user exists by Aurora user ID
        const existingUser = this.findByAuroraUserId(auroraUserId);

        if (existingUser) {
            // Update email if changed
            if (existingUser.email !== auroraUserInfo.email) {
                db.prepare(`
                    UPDATE users
                    SET email = ?, updated_at = CURRENT_TIMESTAMP
                    WHERE id = ?
                `).run(auroraUserInfo.email, existingUser.id);
            }
            return this.findById(existingUser.id);
        }

        // Check if a user with this email already exists (e.g., admin account)
        const existingEmailUser = this.findByEmail(auroraUserInfo.email);
        if (existingEmailUser) {
            // Link the Aurora user ID to the existing account
            db.prepare(`
                UPDATE users
                SET aurora_user_id = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
            `).run(auroraUserId, existingEmailUser.id);
            return this.findById(existingEmailUser.id);
        }

        // Create new user
        return await this.create(
            auroraUserInfo.email,
            null, // No password for OAuth users
            false,
            auroraUserId
        );
    }

    /**
     * Update user
     */
    update(userId, updates) {
        const allowedFields = ['email', 'is_blocked'];
        const fields = [];
        const values = [];

        for (const [key, value] of Object.entries(updates)) {
            if (allowedFields.includes(key)) {
                fields.push(`${key} = ?`);
                values.push(value);
            }
        }

        if (fields.length === 0) {
            return this.findById(userId);
        }

        fields.push('updated_at = CURRENT_TIMESTAMP');
        values.push(userId);

        const stmt = db.prepare(`
            UPDATE users
            SET ${fields.join(', ')}
            WHERE id = ?
        `);

        stmt.run(...values);
        return this.findById(userId);
    }

    /**
     * Block/unblock user
     */
    setBlocked(userId, isBlocked) {
        db.prepare('UPDATE users SET is_blocked = ? WHERE id = ?').run(isBlocked ? 1 : 0, userId);
    }

    /**
     * Get all users (admin only)
     */
    getAllUsers(limit = 100, offset = 0) {
        return db.prepare(`
            SELECT id, email, is_admin, is_blocked, aurora_user_id, created_at
            FROM users
            ORDER BY created_at DESC
            LIMIT ? OFFSET ?
        `).all(limit, offset);
    }

    /**
     * Delete user (hard delete)
     */
    delete(userId) {
        db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    }
}

export default new UserService();
