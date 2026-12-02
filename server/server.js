// Member 1: starts the app.
// Other members only add ONE line here: the line that mounts their router (already done below).
const path = require('path');
const express = require('express');
const session = require('express-session');
const { connectDB } = require('./db');
const User = require('./models/User');

const app = express();

/* ---------- Global middleware ---------- */
app.use(express.json()); // read JSON request bodies into req.body
app.use((req, res, next) => {
  req.body = req.body || {}; // so routes can always read req.body.something
  next();
});
app.use(session({
  name: 'vitrine.sid',
  secret: process.env.SESSION_SECRET || 'vitrine-dev-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000 }, // 8 hours, not readable by JavaScript
}));

/* ---------- Frontend: static HTML / CSS / JS (the client/ folder) ---------- */
app.use(express.static(path.join(__dirname, '..', 'client')));

/* ---------- REST API: one router per module ---------- */
app.use('/api/auth', require('./routes/auth.routes'));           // Member 1
app.use('/api/admin', require('./routes/admin.routes'));         // Member 1
app.use('/api/seller', require('./routes/seller.routes'));       // Member 2
app.use('/api', require('./routes/catalog.routes'));             // Member 3: /api/vitrines, /api/categories, /api/products
app.use('/api/favorites', require('./routes/favorites.routes')); // Member 3
app.use('/api/cart', require('./routes/cart.routes'));           // Member 4
app.use('/api/orders', require('./routes/orders.routes'));       // Member 4

/* ---------- Errors ---------- */
app.use('/api', (req, res) => res.status(404).json({ error: `No API route for ${req.method} ${req.originalUrl}` }));
app.use(require('./middleware/errors'));

/* ---------- Start: connect to MongoDB first, then listen ---------- */
async function start() {
  await connectDB();
  if ((await User.countDocuments()) === 0) {
    await require('./seed').seed(); // first run on an empty database: load the demo data
    console.log('Demo data loaded (first run).');
  }
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => console.log(`Vitrine Platform is running at http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('Could not start:', err.message);
  process.exit(1);
});
