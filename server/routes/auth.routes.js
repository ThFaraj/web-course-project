const express = require('express');
const User = require('../models/User');
const { isEmail } = require('../utils/validate');

const router = express.Router();

function publicUser(user) {
  return {
    id: user.id || String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

// Start a new session with only safe user fields
function startSession(req, user) {
  const safeUser = publicUser(user);
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);

      req.session.userId = safeUser.id;
      req.session.user = safeUser;

      req.session.save((err) => {
        if (err) return reject(err);
        resolve(safeUser);
      });
    });
  });
}

// ---------- REGISTER ----------
// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body || {};

    if (
      typeof name !== 'string' || !name.trim() ||
      typeof email !== 'string' || !email.trim() ||
      typeof password !== 'string' || password.length < 6 ||
      (role && !['customer', 'seller'].includes(role))
    ) {
      return res.status(400).json({
        error: 'Please provide valid registration data (password must be at least 6 characters).',
      });
    }

    if (!isEmail(email.trim())) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        error: 'Email is already registered.',
      });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: role || 'customer',
    });

    const safeUser = await startSession(req, user);
    return res.status(201).json({ user: safeUser });
  } catch (err) {
    return next(err);
  }
});

// ---------- LOGIN ----------
// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};

    if (
      typeof email !== 'string' ||
      !email.trim() ||
      typeof password !== 'string' ||
      !password
    ) {
      return res.status(400).json({
        error: 'Email and password are required.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Password is select:false, so explicitly include it only for verification
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        error: 'Invalid email or password.',
      });
    }

    const safeUser = await startSession(req, user);
    return res.status(200).json({ user: safeUser });
  } catch (err) {
    return next(err);
  }
});

// ---------- LOGOUT ----------
// POST /api/auth/logout
router.post('/logout', (req, res) => {
  if (!req.session) {
    return res.sendStatus(204);
  }

  req.session.destroy((err) => {
    if (err) {
      console.error('Logout error:', err.message);
      return res.status(500).json({
        error: 'Logout failed.',
      });
    }

    res.clearCookie('vitrine.sid', {
      httpOnly: true,
      sameSite: 'lax',
    });

    return res.sendStatus(204);
  });
});

// ---------- CURRENT USER ----------
// GET /api/auth/me
router.get('/me', async (req, res, next) => {
  try {
    const userId = req.session?.userId || req.session?.user?.id;
    if (!userId) {
      return res.status(200).json({ user: null });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(200).json({ user: null });
    }

    const safeUser = publicUser(user);
    req.session.user = safeUser;
    return res.status(200).json({ user: safeUser });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
