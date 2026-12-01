// Member 1: FR1 registration, login, logout and "who am I".
const express = require('express');
const bcrypt = require('bcryptjs');
const { db } = require('../db');
const { missingFields, isEmail, clean } = require('../utils/validate');

const router = express.Router();

// Logs the user in with a fresh session id (protects against session fixation)
function startSession(req, res, user, statusCode) {
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: 'Could not start a session' });
    req.session.user = user; // { id, name, email, role } (never the password hash)
    res.status(statusCode).json({ user });
  });
}

// POST /api/auth/register   { name, email, password, role: "customer" | "seller" }
router.post('/register', (req, res) => {
  const missing = missingFields(req.body, ['name', 'email', 'password', 'role']);
  if (missing.length) return res.status(400).json({ error: `Missing fields: ${missing.join(', ')}` });

  const name = clean(req.body.name);
  const email = clean(req.body.email).toLowerCase();
  const password = String(req.body.password);
  const role = req.body.role;

  if (name.length < 2) return res.status(400).json({ error: 'Name must be at least 2 characters' });
  if (!isEmail(email)) return res.status(400).json({ error: 'Email address is not valid' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  if (!['customer', 'seller'].includes(role)) {
    return res.status(400).json({ error: 'Role must be customer or seller' }); // nobody can register as admin
  }

  const taken = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (taken) return res.status(409).json({ error: 'This email is already registered' });

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
    .run(name, email, passwordHash, role);

  startSession(req, res, { id: Number(result.lastInsertRowid), name, email, role }, 201);
});

// POST /api/auth/login   { email, password }
router.post('/login', (req, res) => {
  const missing = missingFields(req.body, ['email', 'password']);
  if (missing.length) return res.status(400).json({ error: 'Email and password are required' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(req.body.email).trim().toLowerCase());
  if (!user || !bcrypt.compareSync(String(req.body.password), user.password_hash)) {
    return res.status(401).json({ error: 'Wrong email or password' }); // same message for both: don't reveal which one
  }
  startSession(req, res, { id: user.id, name: user.name, email: user.email, role: user.role }, 200);
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('vitrine.sid');
    res.status(204).end();
  });
});

// GET /api/auth/me   ->  { user: {...} }  or  { user: null } for guests
router.get('/me', (req, res) => {
  res.json({ user: req.session.user || null });
});

module.exports = router;
