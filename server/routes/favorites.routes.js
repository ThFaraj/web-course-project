// Member 3: FR7 personal favorites. Customers only.
const express = require('express');
const { db } = require('../db');
const { requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireRole('customer'));

// GET /api/favorites   ->  my saved products
router.get('/', (req, res) => {
  res.json(db.prepare(`
    SELECT p.*, v.name AS vitrine_name, f.created_at AS favorited_at
    FROM favorites f
    JOIN products p ON p.id = f.product_id
    JOIN vitrines v ON v.id = p.vitrine_id
    WHERE f.user_id = ? AND v.status = 'active'
    ORDER BY f.created_at DESC`).all(req.session.user.id));
});

// POST /api/favorites   { product_id }
router.post('/', (req, res) => {
  const productId = Number(req.body.product_id);
  if (!productId) return res.status(400).json({ error: 'product_id is required' });

  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const userId = req.session.user.id;
  const already = db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND product_id = ?').get(userId, productId);
  if (already) return res.status(200).json({ product_id: productId, is_favorite: 1 }); // nothing new to create

  db.prepare('INSERT INTO favorites (user_id, product_id) VALUES (?, ?)').run(userId, productId);
  res.status(201).json({ product_id: productId, is_favorite: 1 });
});

// DELETE /api/favorites/:productId
router.delete('/:productId', (req, res) => {
  const result = db.prepare('DELETE FROM favorites WHERE user_id = ? AND product_id = ?')
    .run(req.session.user.id, Number(req.params.productId));
  if (result.changes === 0) return res.status(404).json({ error: 'This product is not in your favorites' });
  res.status(204).end();
});

module.exports = router;
