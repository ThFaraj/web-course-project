// Member 1: FR1 registration, login, logout and "who am I".
const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { missingFields, isEmail, clean } = require('../utils/validate');

const router = express.Router();

// Logs the user in with a fresh session id (protects against session fixation)
function startSession(req, res, user, statusCode) {
  const sessionUser = { id: user.id, name: user.name, email: user.email, role: user.role }; // never the password
  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: 'Could not start a session' });
    req.session.user = sessionUser;
    res.status(statusCode).json({ user: sessionUser });
  });
}

// POST /api/auth/register   { name, email, password, role: "customer" | "seller" }
router.post('/register', async (req, res) => {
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

  if (await User.exists({ email })) return res.status(409).json({ error: 'This email is already registered' });

  const user = await User.create({ name, email, password: bcrypt.hashSync(password, 10), role });
  startSession(req, res, user, 201);
});

// POST /api/auth/login   { email, password }
router.post('/login', async (req, res) => {
  const missing = missingFields(req.body, ['email', 'password']);
  if (missing.length) return res.status(400).json({ error: 'Email and password are required' });

  const user = await User.findOne({ email: String(req.body.email).trim().toLowerCase() });
  if (!user || !bcrypt.compareSync(String(req.body.password), user.password)) {
    return res.status(401).json({ error: 'Wrong email or password' }); // same message for both: don't reveal which one
  }
  startSession(req, res, user, 200);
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
