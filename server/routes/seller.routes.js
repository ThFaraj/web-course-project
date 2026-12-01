// Member 2: FR2 my vitrine, FR3 categories, FR4 products, FR10 seller dashboard.
// Every route is seller-only, and every query is filtered by the seller's OWN vitrine (req.vitrine.id).
// A product or category that belongs to another vitrine is simply "not found" (404).
const express = require('express');
const { db } = require('../db');
const { requireRole, loadMyVitrine } = require('../middleware/auth');
const { missingFields, isEmail, isPrice, clean } = require('../utils/validate');

const router = express.Router();
router.use(requireRole('seller'));

/* ===================== FR2: My vitrine ===================== */

function vitrineError(body) {
  if (!clean(body.name)) return 'Vitrine name is required';
  if (body.contact_email && !isEmail(body.contact_email)) return 'Contact email is not valid';
  if (body.status && !['active', 'inactive'].includes(body.status)) return 'Status must be active or inactive';
  return null;
}

// GET /api/seller/vitrine
router.get('/vitrine', loadMyVitrine, (req, res) => {
  res.json(req.vitrine);
});

// POST /api/seller/vitrine   { name, description, logo_url, contact_phone, contact_email, status }
router.post('/vitrine', (req, res) => {
  const error = vitrineError(req.body);
  if (error) return res.status(400).json({ error });

  const existing = db.prepare('SELECT id FROM vitrines WHERE seller_id = ?').get(req.session.user.id);
  if (existing) return res.status(409).json({ error: 'You already have a vitrine' });

  const b = req.body;
  const result = db.prepare(`
    INSERT INTO vitrines (seller_id, name, description, logo_url, contact_phone, contact_email, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(req.session.user.id, clean(b.name), clean(b.description), clean(b.logo_url),
      clean(b.contact_phone), clean(b.contact_email), b.status || 'active');

  res.status(201).json(db.prepare('SELECT * FROM vitrines WHERE id = ?').get(result.lastInsertRowid));
});

// PUT /api/seller/vitrine   (full update: send every field)
router.put('/vitrine', loadMyVitrine, (req, res) => {
  const error = vitrineError(req.body);
  if (error) return res.status(400).json({ error });

  const b = req.body;
  db.prepare(`
    UPDATE vitrines SET name = ?, description = ?, logo_url = ?, contact_phone = ?, contact_email = ?, status = ?
    WHERE id = ?`)
    .run(clean(b.name), clean(b.description), clean(b.logo_url),
      clean(b.contact_phone), clean(b.contact_email), b.status || 'active', req.vitrine.id);

  res.json(db.prepare('SELECT * FROM vitrines WHERE id = ?').get(req.vitrine.id));
});

/* ===================== FR3: Categories ===================== */

// GET /api/seller/categories
router.get('/categories', loadMyVitrine, (req, res) => {
  res.json(db.prepare(`
    SELECT c.id, c.vitrine_id, c.name,
           (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
    FROM categories c
    WHERE c.vitrine_id = ?
    ORDER BY c.name`).all(req.vitrine.id));
});

// POST /api/seller/categories   { name }
router.post('/categories', loadMyVitrine, (req, res) => {
  const name = clean(req.body.name);
  if (!name) return res.status(400).json({ error: 'Category name is required' });

  const duplicate = db.prepare('SELECT id FROM categories WHERE vitrine_id = ? AND name = ?').get(req.vitrine.id, name);
  if (duplicate) return res.status(409).json({ error: 'You already have a category with this name' });

  const result = db.prepare('INSERT INTO categories (vitrine_id, name) VALUES (?, ?)').run(req.vitrine.id, name);
  res.status(201).json({ id: Number(result.lastInsertRowid), vitrine_id: req.vitrine.id, name, product_count: 0 });
});

// PUT /api/seller/categories/:id   { name }
router.put('/categories/:id', loadMyVitrine, (req, res) => {
  const name = clean(req.body.name);
  if (!name) return res.status(400).json({ error: 'Category name is required' });

  const category = db.prepare('SELECT * FROM categories WHERE id = ? AND vitrine_id = ?').get(Number(req.params.id), req.vitrine.id);
  if (!category) return res.status(404).json({ error: 'Category not found' });

  const duplicate = db.prepare('SELECT id FROM categories WHERE vitrine_id = ? AND name = ? AND id <> ?')
    .get(req.vitrine.id, name, category.id);
  if (duplicate) return res.status(409).json({ error: 'You already have a category with this name' });

  db.prepare('UPDATE categories SET name = ? WHERE id = ?').run(name, category.id);
  res.json({ ...category, name });
});

// DELETE /api/seller/categories/:id
router.delete('/categories/:id', loadMyVitrine, (req, res) => {
  const category = db.prepare('SELECT * FROM categories WHERE id = ? AND vitrine_id = ?').get(Number(req.params.id), req.vitrine.id);
  if (!category) return res.status(404).json({ error: 'Category not found' });

  const used = db.prepare('SELECT COUNT(*) AS n FROM products WHERE category_id = ?').get(category.id).n;
  if (used > 0) {
    return res.status(409).json({ error: `This category still has ${used} product(s). Move or delete them first.` });
  }
  db.prepare('DELETE FROM categories WHERE id = ?').run(category.id);
  res.status(204).end();
});

/* ===================== FR4: Products / services ===================== */

function productError(body, vitrineId) {
  const missing = missingFields(body, ['name', 'price', 'category_id']);
  if (missing.length) return `Missing fields: ${missing.join(', ')}`;
  if (!isPrice(body.price)) return 'Price must be a number of 0 or more';
  const category = db.prepare('SELECT id FROM categories WHERE id = ? AND vitrine_id = ?').get(Number(body.category_id), vitrineId);
  if (!category) return 'Choose one of your own categories';
  return null;
}

// true/1/"1" -> 1, false/0/"0" -> 0, missing -> 1 (available by default)
const toAvailable = (value) => ([false, 0, '0', 'false'].includes(value) ? 0 : 1);

// GET /api/seller/products
router.get('/products', loadMyVitrine, (req, res) => {
  res.json(db.prepare(`
    SELECT p.*, c.name AS category_name
    FROM products p
    JOIN categories c ON c.id = p.category_id
    WHERE p.vitrine_id = ?
    ORDER BY p.id DESC`).all(req.vitrine.id));
});

// POST /api/seller/products   { name, description, image_url, category_id, price, is_available }
router.post('/products', loadMyVitrine, (req, res) => {
  const error = productError(req.body, req.vitrine.id);
  if (error) return res.status(400).json({ error });

  const b = req.body;
  const result = db.prepare(`
    INSERT INTO products (vitrine_id, category_id, name, description, image_url, price, is_available)
    VALUES (?, ?, ?, ?, ?, ?, ?)`)
    .run(req.vitrine.id, Number(b.category_id), clean(b.name), clean(b.description), clean(b.image_url),
      Number(b.price), toAvailable(b.is_available));

  res.status(201).json(db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid));
});

// PUT /api/seller/products/:id   (full update: send every field)
router.put('/products/:id', loadMyVitrine, (req, res) => {
  const product = db.prepare('SELECT id FROM products WHERE id = ? AND vitrine_id = ?').get(Number(req.params.id), req.vitrine.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const error = productError(req.body, req.vitrine.id);
  if (error) return res.status(400).json({ error });

  const b = req.body;
  db.prepare(`
    UPDATE products SET category_id = ?, name = ?, description = ?, image_url = ?, price = ?, is_available = ?
    WHERE id = ?`)
    .run(Number(b.category_id), clean(b.name), clean(b.description), clean(b.image_url),
      Number(b.price), toAvailable(b.is_available), product.id);

  res.json(db.prepare('SELECT * FROM products WHERE id = ?').get(product.id));
});

// DELETE /api/seller/products/:id
// (favorites and cart items of this product are removed by ON DELETE CASCADE;
//  old orders keep the product's name and price because order_items stores a copy)
router.delete('/products/:id', loadMyVitrine, (req, res) => {
  const result = db.prepare('DELETE FROM products WHERE id = ? AND vitrine_id = ?').run(Number(req.params.id), req.vitrine.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Product not found' });
  res.status(204).end();
});

/* ===================== FR10: Seller dashboard ===================== */

// GET /api/seller/dashboard
router.get('/dashboard', loadMyVitrine, (req, res) => {
  const id = req.vitrine.id;
  const count = (sql) => db.prepare(sql).get(id).n;

  const ordersByStatus = { pending: 0, accepted: 0, ready: 0, completed: 0 };
  for (const row of db.prepare('SELECT status, COUNT(*) AS n FROM orders WHERE vitrine_id = ? GROUP BY status').all(id)) {
    ordersByStatus[row.status] = row.n;
  }

  res.json({
    vitrine: { id, name: req.vitrine.name, status: req.vitrine.status },
    counts: {
      products: count('SELECT COUNT(*) AS n FROM products WHERE vitrine_id = ?'),
      available_products: count('SELECT COUNT(*) AS n FROM products WHERE vitrine_id = ? AND is_available = 1'),
      categories: count('SELECT COUNT(*) AS n FROM categories WHERE vitrine_id = ?'),
      orders: count('SELECT COUNT(*) AS n FROM orders WHERE vitrine_id = ?'),
      favorites: count('SELECT COUNT(*) AS n FROM favorites f JOIN products p ON p.id = f.product_id WHERE p.vitrine_id = ?'),
    },
    orders_by_status: ordersByStatus,
    completed_orders_value: db.prepare(
      "SELECT COALESCE(SUM(total), 0) AS v FROM orders WHERE vitrine_id = ? AND status = 'completed'").get(id).v,
    top_products: db.prepare(`
      SELECT oi.product_name AS name, SUM(oi.quantity) AS quantity
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.vitrine_id = ?
      GROUP BY oi.product_name
      ORDER BY quantity DESC
      LIMIT 3`).all(id),
  });
});

module.exports = router;
