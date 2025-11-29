const fs = require('fs');
const path = require('path');
const { pool } = require('./db');

async function runMigrations() {
  console.log('Running DB migrations...');

  // Create migrations table
  await pool.query(`
    CREATE TABLE IF NOT EXISTS migrations (
      id SERIAL PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      run_at TIMESTAMP DEFAULT NOW()
    );
  `);

  const migrationsDir = path.join(__dirname, '..', 'migrations');
  const files = fs.readdirSync(migrationsDir).sort();

  for (const file of files) {
    const exists = await pool.query(
      'SELECT 1 FROM migrations WHERE name=$1',
      [file]
    );

    if (exists.rows.length > 0) {
      console.log(`✓ Already applied: ${file}`);
      continue;
    }

    const filePath = path.join(migrationsDir, file);
    console.log(`→ Applying migration: ${file}`);
    const sql = fs.readFileSync(filePath, 'utf8');
    await pool.query(sql);

    await pool.query(
      'INSERT INTO migrations (name) VALUES ($1)',
      [file]
    );

    console.log(`✔ Migration applied: ${file}`);
  }

  console.log('All migrations complete.');
}

module.exports = { runMigrations };