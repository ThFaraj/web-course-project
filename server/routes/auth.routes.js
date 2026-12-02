
const express = require('express');
const User = require('../models/User');

const router = express.Router();

// Start a new session
function startSession(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => {
      if (err) return reject(err);

      req.session.userId = user.id;
      req.session.user = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      };

      req.session.save((err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  });
}

// ---------- REGISTER ----------
// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body || {};

    // Validate input
 if (
  typeof name !== 'string' || !name.trim() ||
  typeof email !== 'string' || !email.trim() ||
  typeof password !== 'string' || !password ||
  (role && !['customer', 'seller'].includes(role))
) {
      return res.status(400).json({
        error: 'Please provide valid registration data.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Check duplicate email
    const existingUser = await User.findOne({
      email: normalizedEmail
    });

    if (existingUser) {
      return res.status(409).json({
        error: 'Email is already registered.'
      });
    }

    // Create user (password is hashed automatically in User.js)
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: role || 'customer'
    });

    // Start session
   await startSession(req, user);

    return res.status(201).json({ user });

  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        error: 'Email is already registered.'
      });
    }

    console.error('Registration error:', err.message);

    return res.status(500).json({
      error: 'Registration failed.'
    });
  }
});

// ---------- LOGIN ----------
// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};

    // Validate input
    if (
      typeof email !== 'string' ||
      !email.trim() ||
      typeof password !== 'string' ||
      !password
    ) {
      return res.status(400).json({
        error: 'Email and password are required.'
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Password is select:false, so explicitly include it
    const user = await User.findOne({
      email: normalizedEmail
    }).select('+password');

    // Wrong email or password
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        error: 'Invalid email or password.'
      });
    }

    // Start session
await startSession(req, user);
    
    return res.status(200).json({ user });

  } catch (err) {
    console.error('Login error:', err.message);

    return res.status(500).json({
      error: 'Login failed.'
    });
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
        error: 'Logout failed.'
      });
    }

    res.clearCookie('vitrine.sid', {
      httpOnly: true,
      sameSite: 'lax'
    });

    return res.sendStatus(204);
  });
});

// ---------- CURRENT USER ----------
// GET /api/auth/me
router.get('/me', async (req, res) => {
  try {
    if (!req.session || !req.session.userId) {
      return res.status(200).json({ user: null });
    }

    const user = await User.findById(req.session.userId);

    if (!user) {
      return res.status(200).json({ user: null });
    }

    return res.status(200).json({ user });

  } catch (err) {
    console.error('Get current user error:', err.message);

    return res.status(500).json({
      error: 'Could not get current user.'
    });
  }
});

module.exports = router;
