/* =========================================
   FairShare Backend
   Express server + SQLite database (fairshare.db)
   This file replaces localStorage as the place
   where group data actually lives.
========================================= */
const express = require('express');
const path = require('path');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');

const app = express();
const PORT = 3000;

// ---- Database setup ----
// This creates (or opens) a file called fairshare.db
// right next to this server.js file. That file IS your database.
const db = new Database(path.join(__dirname, 'fairshare.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS groups (
    id TEXT PRIMARY KEY,
    password_hash TEXT NOT NULL,
    data TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);

// ---- Middleware ----
app.use(express.json({ limit: '15mb' })); // 15mb because QR/avatar/receipt images are sent as base64
app.use(express.static(path.join(__dirname, 'public'))); // serves index.html, script.js, styles.css

// ---- Helpers ----
function emptyGroupData(members) {
  return { members, expenses: [], qrs: {}, avatars: {} };
}

// ---- API routes ----

// Create a new group
app.post('/api/signup', (req, res) => {
  const { groupId, password, members } = req.body;

  if (!groupId || !password) {
    return res.status(400).json({ ok: false, error: 'Group ID and password are required.' });
  }

  const specialCharRegex = /[!@#$%^&*(),.?":{}|<>_]/;
  if (password.length < 6 || !specialCharRegex.test(password)) {
    return res.status(400).json({ ok: false, error: 'Password must be at least 6 characters and include a special character.' });
  }

  const existing = db.prepare('SELECT id FROM groups WHERE id = ?').get(groupId);
  if (existing) {
    return res.status(409).json({ ok: false, error: 'This Group ID is already taken.' });
  }

  const finalMembers = (members && members.length) ? members : ['You'];
  const passwordHash = bcrypt.hashSync(password, 10);
  const data = JSON.stringify(emptyGroupData(finalMembers));

  db.prepare('INSERT INTO groups (id, password_hash, data) VALUES (?, ?, ?)')
    .run(groupId, passwordHash, data);

  res.json({ ok: true });
});

// Sign in to an existing group
app.post('/api/signin', (req, res) => {
  const { groupId, password } = req.body;
  const row = db.prepare('SELECT * FROM groups WHERE id = ?').get(groupId);

  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ ok: false, error: 'Invalid Group ID or password.' });
  }

  res.json({ ok: true });
});

// Get the current data for a group (used on page load / dashboard open)
app.get('/api/group/:groupId', (req, res) => {
  const row = db.prepare('SELECT data FROM groups WHERE id = ?').get(req.params.groupId);
  if (!row) return res.status(404).json({ ok: false, error: 'Group not found.' });
  res.json({ ok: true, data: JSON.parse(row.data) });
});

// Save the current data for a group (used after every change: new expense, new member, QR upload, etc.)
app.put('/api/group/:groupId', (req, res) => {
  const row = db.prepare('SELECT id FROM groups WHERE id = ?').get(req.params.groupId);
  if (!row) return res.status(404).json({ ok: false, error: 'Group not found.' });

  const { members = [], expenses = [], qrs = {}, avatars = {} } = req.body;
  const data = JSON.stringify({ members, expenses, qrs, avatars });

  db.prepare('UPDATE groups SET data = ? WHERE id = ?').run(data, req.params.groupId);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`FairShare server running: http://localhost:${PORT}`);
  console.log(`Database file: ${path.join(__dirname, 'fairshare.db')}`);
});
