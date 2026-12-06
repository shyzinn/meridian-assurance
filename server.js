/*
 * Meridian Expenses — staff expense portal (Express edition).
 * HARDENED VERSION — corrected for CCT PGDip Cybersecurity CA1.
 */
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const { canViewClaim, profileUpdates, validClaim, hasRole } = require('./security-policy');
const app = express();
app.disable('x-powered-by');
const db = new Database(process.env.DB_PATH || path.join(__dirname, 'expenses.db'));

// FIX (CWE-798): secret must come from the environment, never be a literal in
// source control, and the app must refuse to start without one.
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET env var must be set to a random value of at least 32 characters');
}

const RECEIPTS_DIR = path.resolve(process.env.RECEIPTS_DIR || path.join(__dirname, 'receipts'));

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());

// FIX (CWE-916 / CWE-759 / CWE-760): salted scrypt instead of unsalted MD5.
function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected);
}

function currentUser(req) {
  const t = req.cookies.token;
  if (!t) return null;
  try {
    return jwt.verify(t, JWT_SECRET, { algorithms: ['HS256'] });
  } catch (e) {
    return null;
  }
}

// FIX (CWE-862): centralise auth/authz instead of leaving routes unguarded.
function requireAuth(req, res, next) {
  const u = currentUser(req);
  if (!u) return res.redirect('/login');
  req.user = u;
  next();
}
function requireRole(...roles) {
  return (req, res, next) => {
    if (!hasRole(req.user, roles)) return res.status(403).send('Forbidden');
    next();
  };
}

app.get('/', requireAuth, (req, res) => {
  // FIX (CWE-89): parameterised query, no string concatenation of request-
  // derived values into SQL text.
  const rows = db.prepare(
    'SELECT * FROM claims WHERE user_id = ? ORDER BY id DESC').all(req.user.uid);
  res.render('index', { claims: rows, user: req.user });
});

app.get('/login', (req, res) => res.render('login', { error: req.query.e || null }));

app.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (typeof username !== 'string' || typeof password !== 'string') {
    return res.redirect('/login?e=' + encodeURIComponent('Invalid username or password.'));
  }
  // FIX (CWE-89): parameterised lookup by username only; password is
  // verified out-of-band so timing/content of the query never depends on it.
  const row = db.prepare(
    'SELECT id, name, role, password FROM users WHERE username = ?').get(username);
  if (!row || !verifyPassword(password, row.password)) {
    // Same generic message either way — avoids username enumeration too.
    return res.redirect('/login?e=' + encodeURIComponent('Invalid username or password.'));
  }
  const token = jwt.sign(
    { uid: row.id, name: row.name, role: row.role },
    JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '2h' });
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax' });
  res.redirect('/');
});

app.get('/logout', (req, res) => { res.clearCookie('token'); res.redirect('/login'); });

app.get('/claim/:id', requireAuth, (req, res) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).send('Bad id');
  const row = db.prepare('SELECT * FROM claims WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).send('Not found');
  // FIX (CWE-639): enforce the ownership/role rule the UI only implied —
  // staff may view their own claims, finance/admin may view any.
  const canView = canViewClaim(req.user, row);
  if (!canView) return res.status(403).send('Forbidden');
  res.render('claim', { c: row });
});

app.post('/claim/new', requireAuth, (req, res) => {
  const merchant = String(req.body.merchant || '').slice(0, 200);
  const amount = Number(req.body.amount);
  const note = String(req.body.note || '').slice(0, 2000);
  if (!validClaim(merchant, amount)) {
    return res.status(400).send('Invalid claim');
  }
  db.prepare(`INSERT INTO claims (user_id, merchant, amount, note, status)
              VALUES (?,?,?,?,'pending')`)
    .run(req.user.uid, merchant, amount, note);
  res.redirect('/');
});

app.get('/receipt', requireAuth, (req, res) => {
  // FIX (CWE-22): allowlist the expected shape of the filename instead of
  // trying to blacklist "..". A strict pattern applied to the full input means
  // there is no traversal syntax left for an attacker to smuggle through,
  // and we still re-verify the resolved path stays under RECEIPTS_DIR.
  const name = String(req.query.f || '');
  if (!/^claim-\d+\.txt$/.test(name)) return res.status(400).send('Invalid receipt name');
  const resolved = path.join(RECEIPTS_DIR, name);
  if (!resolved.startsWith(RECEIPTS_DIR + path.sep)) return res.status(400).send('Invalid receipt name');
  const claimId = Number(name.match(/^claim-(\d+)\.txt$/)[1]);
  const claim = db.prepare('SELECT * FROM claims WHERE id = ?').get(claimId);
  if (!claim) return res.status(404).send('Not found');
  if (!canViewClaim(req.user, claim)) return res.status(403).send('Forbidden');
  if (!fs.existsSync(resolved)) return res.status(404).send('Not found');
  res.sendFile(resolved);
});

app.get('/export', requireAuth, requireRole('finance', 'admin'), (req, res) => {
  const month = String(req.query.month || '2026-09');
  // FIX (CWE-78): validate shape AND, more importantly, never hand the
  // value to a shell at all — build the CSV in-process from a parameterised
  // query result. There is no command for an attacker to inject into.
  if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).send('Invalid month');
  const rows = db.prepare('SELECT * FROM claims').all();
  const header = ['id', 'user_id', 'merchant', 'amount', 'note', 'status'];
  const csvEscape = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [header.join(',')]
    .concat(rows.map((r) => header.map((h) => csvEscape(r[h])).join(',')))
    .join('\n');
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="expenses-${month}.csv"`);
  res.send(csv);
});

app.post('/profile', requireAuth, (req, res) => {
  // FIX (CWE-915 + CWE-89): an explicit allowlist of editable columns,
  // values bound as parameters, and no path by which a client can set
  // `role` (or any other column) on their own account. Column *names*
  // can never be parameter-bound by the driver, so the allowlist check
  // has to happen in application code — see write-up for why this is
  // a structurally different fix from "just use placeholders".
  const updates = profileUpdates(req.body);
  if (updates.name) {
    db.prepare('UPDATE users SET name = ? WHERE id = ?').run(updates.name, req.user.uid);
  }
  res.redirect('/');
});

app.get('/admin/users', requireAuth, requireRole('admin'), (req, res) => {
  const rows = db.prepare('SELECT id, username, name, role FROM users').all();
  res.render('admin', { users: rows });
});

app.get('/go', (req, res) => {
  // FIX (CWE-601): only ever redirect to a same-site relative path.
  const next = String(req.query.next || '/');
  const safe = /^\/(?!\/)[A-Za-z0-9/_-]*$/.test(next) ? next : '/';
  res.redirect(safe);
});

// FIX (CWE-215/CWE-200): the /debug/config endpoint is removed outright —
// an internal-only diagnostics route is not a safe place for secrets or a
// production-reachable attack surface, authenticated or not.

if (require.main === module) {
  const port = Number(process.env.PORT || 3001);
  const server = app.listen(port, '127.0.0.1', () => console.log(`READY ${server.address().port}`));
}
module.exports = app;
