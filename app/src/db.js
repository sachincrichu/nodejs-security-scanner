const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function init() {
  const sqlPath = path.join(__dirname, '..', '..', 'sql', 'init.sql');
  if (fs.existsSync(sqlPath)) {
    const sql = fs.readFileSync(sqlPath).toString();
    await pool.query(sql);
  } else {
    console.warn('init.sql not found at', sqlPath);
  }
}

module.exports = { pool, init };
