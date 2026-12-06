/* Create expenses.db with sample data. No real people, no real money. */
const Database = require('better-sqlite3');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const file = process.env.DB_PATH || path.join(__dirname, 'expenses.db');
const receiptsDir = process.env.RECEIPTS_DIR || path.join(__dirname, 'receipts');
if (fs.existsSync(file)) fs.unlinkSync(file);
const db = new Database(file);
db.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT, password TEXT, name TEXT, role TEXT);
         CREATE TABLE claims (id INTEGER PRIMARY KEY, user_id INTEGER, merchant TEXT,
                              amount REAL, note TEXT, status TEXT);`);
// FIX (CWE-916): salted scrypt instead of unsalted MD5.
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}
const accounts = [['jdoe','Jane Doe','staff'], ['rsmith','Rob Smith','staff'],
  ['achen','Ada Chen','finance'], ['admin','System Admin','admin']];
for (const [username,name,role] of accounts) {
  const password = process.env.DEMO_PASSWORD || crypto.randomBytes(18).toString('base64url');
  db.prepare('INSERT INTO users (username,password,name,role) VALUES (?,?,?,?)')
    .run(username,hashPassword(password),name,role);
  if (!process.env.DEMO_PASSWORD) console.log(`${username} (${role}): ${password}`);
}
[[1,'Dublin Coach',24.5,'Client visit'],[1,'Aer Lingus',310,'Conference travel'],
 [2,'Tesco',18.2,'Team lunch'],[3,'Hotel Riu',480,'Offsite accommodation'],
 [4,'Amazon',129.99,'Spare laptop charger']]
  .forEach((c) => db.prepare("INSERT INTO claims (user_id,merchant,amount,note,status) VALUES (?,?,?,?,'pending')").run(...c));
fs.mkdirSync(receiptsDir, { recursive: true });
for (let i = 1; i <= 5; i++)
  fs.writeFileSync(path.join(receiptsDir, `claim-${i}.txt`),
    `Meridian Expenses — receipt for claim ${i}\nSample data. Not a real receipt.\n`);
console.log('seeded:', file);
