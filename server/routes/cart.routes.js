// Member 4: FR8 cart. Customers only.
// Business rule: a cart holds products from ONE vitrine only.
// carts.vitrine_id is the "lock": set by the first product, cleared when the cart becomes empty.
const express = require('express');
const { db, transaction } = require('../db');
const { requireRole } = require('../middleware/auth');
const { isPositiveInt } = require('../utils/validate');

const router = express.Router();
router.use(requireRole('customer'));

// The customer's cart (created the first time). An empty cart is always unlocked.
function getMyCart(customerId) {
  let cart = db.prepare('SELECT * FROM carts WHERE customer_id = ?').get(customerId);
  if (!cart) {
    db.prepare('INSERT INTO carts (customer_id) VALUES (?)').run(customerId);
    cart = db.prepare('SELECT * FROM carts WHERE customer_id = ?').get(customerId);
  }
  const itemCount = db.prepare('SELECT COUNT(*) AS n FROM cart_items WHERE cart_id = ?').get(cart.id).n;
  if (itemCount === 0 && cart.vitrine_id !== null) {
    db.prepare('UPDATE carts SET vitrine_id = NULL WHERE id = ?').run(cart.id);
    cart.vitrine_id = null;
  }
  return cart;
}

// What the cart page shows: items, line totals and the estimated total
function cartView(customerId) {
  const cart = getMyCart(customerId);
  const items = db.prepare(`
    SELECT ci.product_id, ci.quantity, p.name, p.price, p.image_url, p.is_available,
           ROUND(p.price * ci.quantity, 2) AS line_total
    FROM cart_items ci
    JOIN products p ON p.id = ci.product_id
    WHERE ci.cart_id = ?
    ORDER BY p.name`).all(cart.id);
  const vitrine = cart.vitrine_id === null ? null
    : db.prepare('SELECT id, name FROM vitrines WHERE id = ?').get(cart.vitrine_id);
  const total = items.reduce((sum, item) => sum + item.line_total, 0);

  return {
    id: cart.id,
    vitrine,
    items,
    item_count: items.reduce((sum, item) => sum + item.quantity, 0),
    total: Math.round(total * 100) / 100,
  };
}

// GET /api/cart
router.get('/', (req, res) => {
  res.json(cartView(req.session.user.id));
});

// POST /api/cart/items   { product_id, quantity }   (adds to the quantity if already in the cart)
router.post('/items', (req, res) => {
  const productId = Number(req.body.product_id);
  const quantity = req.body.quantity === undefined ? 1 : Number(req.body.quantity);
  if (!productId) return res.status(400).json({ error: 'product_id is required' });
  if (!isPositiveInt(quantity)) return res.status(400).json({ error: 'Quantity must be a whole number of 1 or more' });

  const product = db.prepare(`
    SELECT p.id, p.vitrine_id, p.is_available, v.status AS vitrine_status
    FROM products p JOIN vitrines v ON v.id = p.vitrine_id
    WHERE p.id = ?`).get(productId);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (!product.is_available || product.vitrine_status !== 'active') {
    return res.status(409).json({ error: 'This product is not available right now' });
  }

  const cart = getMyCart(req.session.user.id);

  // THE SINGLE-VITRINE RULE
  if (cart.vitrine_id !== null && cart.vitrine_id !== product.vitrine_id) {
    return res.status(409).json({
      error: 'Your cart already has products from another vitrine. Submit or empty your cart first.',
      code: 'CART_OTHER_VITRINE',
    });
  }

  transaction(() => {
    if (cart.vitrine_id === null) {
      db.prepare('UPDATE carts SET vitrine_id = ? WHERE id = ?').run(product.vitrine_id, cart.id); // lock the cart
    }
    const item = db.prepare('SELECT quantity FROM cart_items WHERE cart_id = ? AND product_id = ?').get(cart.id, productId);
    if (item) {
      db.prepare('UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND product_id = ?')
        .run(item.quantity + quantity, cart.id, productId);
    } else {
      db.prepare('INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)').run(cart.id, productId, quantity);
    }
  });

  res.status(201).json(cartView(req.session.user.id));
});

// PATCH /api/cart/items/:productId   { quantity }
router.patch('/items/:productId', (req, res) => {
  const quantity = Number(req.body.quantity);
  if (!isPositiveInt(quantity)) return res.status(400).json({ error: 'Quantity must be a whole number of 1 or more' });

  const cart = getMyCart(req.session.user.id);
  const result = db.prepare('UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND product_id = ?')
    .run(quantity, cart.id, Number(req.params.productId));
  if (result.changes === 0) return res.status(404).json({ error: 'This product is not in your cart' });

  res.json(cartView(req.session.user.id));
});

// DELETE /api/cart/items/:productId
router.delete('/items/:productId', (req, res) => {
  const cart = getMyCart(req.session.user.id);
  const result = db.prepare('DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?')
    .run(cart.id, Number(req.params.productId));
  if (result.changes === 0) return res.status(404).json({ error: 'This product is not in your cart' });

  getMyCart(req.session.user.id); // unlocks the cart if it is now empty
  res.status(204).end();
});

// DELETE /api/cart   (empty the whole cart)
router.delete('/', (req, res) => {
  const cart = getMyCart(req.session.user.id);
  transaction(() => {
    db.prepare('DELETE FROM cart_items WHERE cart_id = ?').run(cart.id);
    db.prepare('UPDATE carts SET vitrine_id = NULL WHERE id = ?').run(cart.id);
  });
  res.status(204).end();
});

module.exports = router;
