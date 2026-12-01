// Member 4: FR9 requests/orders.
// A customer submits the cart as an order. The seller moves it forward one step at a time:
//   pending -> accepted -> ready -> completed
const express = require('express');
const { db, transaction } = require('../db');
const { requireRole, loadMyVitrine } = require('../middleware/auth');

const router = express.Router();

const STATUSES = ['pending', 'accepted', 'ready', 'completed'];
const NEXT_STATUS = { pending: 'accepted', accepted: 'ready', ready: 'completed' }; // "completed" is final

// Adds the order's items to each order
function withItems(orders) {
  const getItems = db.prepare('SELECT product_id, product_name, unit_price, quantity FROM order_items WHERE order_id = ? ORDER BY id');
  return orders.map((order) => ({ ...order, items: getItems.all(order.id) }));
}

// POST /api/orders   ->  submit my cart as a request/order (customer)
router.post('/', requireRole('customer'), (req, res) => {
  const customerId = req.session.user.id;
  const cart = db.prepare('SELECT * FROM carts WHERE customer_id = ?').get(customerId);
  const items = !cart ? [] : db.prepare(`
    SELECT ci.product_id, ci.quantity, p.name, p.price, p.is_available, v.status AS vitrine_status
    FROM cart_items ci
    JOIN products p ON p.id = ci.product_id
    JOIN vitrines v ON v.id = p.vitrine_id
    WHERE ci.cart_id = ?`).all(cart.id);

  if (items.length === 0) return res.status(400).json({ error: 'Your cart is empty' });

  const unavailable = items.filter((i) => !i.is_available || i.vitrine_status !== 'active').map((i) => i.name);
  if (unavailable.length) {
    return res.status(409).json({ error: `No longer available: ${unavailable.join(', ')}. Remove them from your cart first.` });
  }

  const total = Math.round(items.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100) / 100;

  // ONE transaction: create the order, copy the items (with today's name and price), empty the cart
  const orderId = transaction(() => {
    const order = db.prepare('INSERT INTO orders (customer_id, vitrine_id, total) VALUES (?, ?, ?)')
      .run(customerId, cart.vitrine_id, total);
    const addItem = db.prepare(
      'INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity) VALUES (?, ?, ?, ?, ?)');
    for (const i of items) addItem.run(order.lastInsertRowid, i.product_id, i.name, i.price, i.quantity);
    db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cart.id);
    db.prepare('UPDATE carts SET vitrine_id = NULL WHERE id = ?').run(cart.id);
    return order.lastInsertRowid;
  });

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  res.status(201).json(withItems([order])[0]);
});

// GET /api/orders/my   ->  my orders and their status (customer)
router.get('/my', requireRole('customer'), (req, res) => {
  const orders = db.prepare(`
    SELECT o.*, v.name AS vitrine_name
    FROM orders o
    JOIN vitrines v ON v.id = o.vitrine_id
    WHERE o.customer_id = ?
    ORDER BY o.id DESC`).all(req.session.user.id);
  res.json(withItems(orders));
});

// GET /api/orders/incoming?status=pending   ->  orders sent to MY vitrine (seller)
router.get('/incoming', requireRole('seller'), loadMyVitrine, (req, res) => {
  const { status } = req.query;
  if (status && !STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${STATUSES.join(', ')}` });
  }
  let sql = `
    SELECT o.*, u.name AS customer_name, u.email AS customer_email
    FROM orders o
    JOIN users u ON u.id = o.customer_id
    WHERE o.vitrine_id = ?`;
  const params = [req.vitrine.id];
  if (status) {
    sql += ' AND o.status = ?';
    params.push(status);
  }
  res.json(withItems(db.prepare(sql + ' ORDER BY o.id DESC').all(...params)));
});

// PATCH /api/orders/:id/status   { status }   ->  move ONE step forward (seller)
router.patch('/:id/status', requireRole('seller'), loadMyVitrine, (req, res) => {
  const { status } = req.body;
  if (!STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${STATUSES.join(', ')}` });
  }

  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND vitrine_id = ?').get(Number(req.params.id), req.vitrine.id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  if (NEXT_STATUS[order.status] !== status) {
    return res.status(409).json({ error: `An order that is "${order.status}" cannot move to "${status}"` });
  }

  db.prepare('UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(status, order.id);
  res.json(withItems([db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id)])[0]);
});

module.exports = router;
