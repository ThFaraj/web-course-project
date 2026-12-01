// Member 1: opens the SQLite database file and creates the tables from schema.sql.
// Every route file uses:  const { db } = require('../db');
const fs = require('fs');
const path = require('path');

let DatabaseSync;
try {
  ({ DatabaseSync } = require('node:sqlite')); // built into Node.js 22.13+, nothing to install
} catch (err) {
  console.error('This project needs Node.js 22.13 or newer (it uses the built-in node:sqlite module).');
  console.error(`You have Node.js ${process.version}. Install the current LTS from https://nodejs.org and try again.`);
  process.exit(1);
}

const DB_FILE = path.join(__dirname, '..', 'data', 'vitrine.db');
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });

const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA foreign_keys = ON;'); // SQLite only checks foreign keys when this is ON
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

// Runs several SQL statements as ONE unit: all of them succeed, or none of them is saved.
function transaction(work) {
  db.exec('BEGIN');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

module.exports = { db, transaction };
