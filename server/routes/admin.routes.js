// Member 1: FR10 administrator dashboard (platform overview). Admin only.
const express = require('express');
const { db } = require('../db');
const { requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireRole('admin')); // every route in this file is admin-only

const count = (sql) => db.prepare(sql).get().n;

// GET /api/admin/dashboard
router.get('/dashboard', (req, res) => {
  const ordersByStatus = { pending: 0, accepted: 0, ready: 0, completed: 0 };
  for (const row of db.prepare('SELECT status, COUNT(*) AS n FROM orders GROUP BY status').all()) {
    ordersByStatus[row.status] = row.n;
  }

  res.json({
    counts: {
      users: count('SELECT COUNT(*) AS n FROM users'),
      customers: count("SELECT COUNT(*) AS n FROM users WHERE role = 'customer'"),
      sellers: count("SELECT COUNT(*) AS n FROM users WHERE role = 'seller'"),
      vitrines: count('SELECT COUNT(*) AS n FROM vitrines'),
      active_vitrines: count("SELECT COUNT(*) AS n FROM vitrines WHERE status = 'active'"),
      categories: count('SELECT COUNT(*) AS n FROM categories'),
      products: count('SELECT COUNT(*) AS n FROM products'),
      orders: count('SELECT COUNT(*) AS n FROM orders'),
    },
    orders_by_status: ordersByStatus,
    completed_orders_value: db.prepare("SELECT COALESCE(SUM(total), 0) AS v FROM orders WHERE status = 'completed'").get().v,
    vitrines: db.prepare(`
      SELECT v.id, v.name, v.status, u.name AS seller_name,
             (SELECT COUNT(*) FROM products p WHERE p.vitrine_id = v.id) AS product_count,
             (SELECT COUNT(*) FROM orders o WHERE o.vitrine_id = v.id)   AS order_count
      FROM vitrines v
      JOIN users u ON u.id = v.seller_id
      ORDER BY order_count DESC, v.name`).all(),
  });
});

// GET /api/admin/users
router.get('/users', (req, res) => {
  res.json(db.prepare('SELECT id, name, email, role, created_at FROM users ORDER BY id').all());
});

module.exports = router;
