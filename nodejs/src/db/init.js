/**
 * Database Initialization Script
 * Run this to create the database schema and initial data
 */
import db from './client.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function initDatabase() {
    console.log('🔧 Initializing Mika AI Dialogue Platform database...');

    try {
        // Read schema file
        const schemaPath = join(__dirname, 'schema.sql');
        const schema = readFileSync(schemaPath, 'utf-8');

        // Remove comments and split into statements
        const cleanSchema = schema
            .split('\n')
            .filter(line => !line.trim().startsWith('--'))
            .join('\n');

        const statements = cleanSchema
            .split(';')
            .map(s => s.trim())
            .filter(s => s.length > 0);

        // Execute schema statements
        db.transaction(() => {
            for (const statement of statements) {
                if (statement.includes('$2a$10$YourBcryptHashWillBeGeneratedInCode')) {
                    // Skip the template INSERT statement
                    continue;
                }
                try {
                    db.prepare(statement).run();
                } catch (err) {
                    console.error('Error executing statement:', statement.substring(0, 100));
                    throw err;
                }
            }
        })();

        console.log('✅ Schema created successfully');

        // Create admin user with hashed password
        const adminPassword = 'admin/123456';
        const passwordHash = await bcrypt.hash(adminPassword, 10);

        const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@example.com');

        if (!existingAdmin) {
            db.prepare(`
                INSERT INTO users (email, password_hash, is_admin, aurora_user_id)
                VALUES (?, ?, 1, NULL)
            `).run('admin@example.com', passwordHash);
            console.log('✅ Admin user created: admin@example.com / admin/123456');
        } else {
            console.log('ℹ️  Admin user already exists');
        }

        // Verify configuration
        const configs = db.prepare('SELECT key FROM config').all();
        console.log(`✅ Configuration entries: ${configs.length}`);

        console.log('\n🎉 Database initialization completed successfully!');
        console.log('\nYou can now start the server with: npm start');
        console.log('Admin login: admin@example.com / admin/123456\n');

    } catch (error) {
        console.error('❌ Database initialization failed:', error);
        process.exit(1);
    } finally {
        db.close();
    }
}

// Run initialization
initDatabase();
