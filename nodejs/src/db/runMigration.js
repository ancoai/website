/**
 * Run Agent configuration migration
 */
import db from './client.js';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

try {
    console.log('Running Agent configuration migration...');

    // Check if agent config already exists
    const existing = db.prepare('SELECT 1 FROM config WHERE key = ?').get('agent');

    if (existing) {
        console.log('Agent configuration already exists, skipping migration');
    } else {
        // Insert Agent configuration
        const stmt = db.prepare(`
            INSERT INTO config (key, value_json) VALUES (?, ?)
        `);

        stmt.run('agent', JSON.stringify({
            enabled: false,
            submodels: [],
            normalize_model: '',
            final_model: '',
            thinking_budget: 4096,
            default_search_enabled: false
        }));

        console.log('✓ Agent configuration added successfully');
    }

    console.log('Migration completed!');
    process.exit(0);

} catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
}
