// Member 3: FR5 browse, FR6 search and filter, FR7 product details.
// Public routes (no login needed). Only ACTIVE vitrines are visible to the public.
const express = require('express');
const { db } = require('../db');

const router = express.Router();

// GET /api/vitrines
router.get('/vitrines', (req, res) => {
  res.json(db.prepare(`
    SELECT v.id, v.name, v.description, v.logo_url,
           (SELECT COUNT(*) FROM products p WHERE p.vitrine_id = v.id) AS product_count
    FROM vitrines v
    WHERE v.status = 'active'
    ORDER BY v.name`).all());
});

// GET /api/vitrines/:id   ->  the vitrine + its categories
router.get('/vitrines/:id', (req, res) => {
  const vitrine = db.prepare(`
    SELECT id, name, description, logo_url, contact_phone, contact_email, status
    FROM vitrines
    WHERE id = ? AND status = 'active'`).get(Number(req.params.id));
  if (!vitrine) return res.status(404).json({ error: 'Vitrine not found' });

  vitrine.categories = db.prepare(`
    SELECT c.id, c.name, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
    FROM categories c
    WHERE c.vitrine_id = ?
    ORDER BY c.name`).all(vitrine.id);
  res.json(vitrine);
});

// GET /api/categories?vitrine_id=1   (fills the category filter on the search page)
router.get('/categories', (req, res) => {
  let sql = `
    SELECT c.id, c.name, c.vitrine_id, v.name AS vitrine_name
    FROM categories c
    JOIN vitrines v ON v.id = c.vitrine_id
    WHERE v.status = 'active'`;
  const params = [];
  if (req.query.vitrine_id) {
    sql += ' AND c.vitrine_id = ?';
    params.push(Number(req.query.vitrine_id));
  }
  res.json(db.prepare(sql + ' ORDER BY v.name, c.name').all(...params));
});

// GET /api/products?q=&vitrine_id=&category_id=&min_price=&max_price=&available=1
router.get('/products', (req, res) => {
  const { q, vitrine_id, category_id, min_price, max_price, available } = req.query;

  // 1) validate the filters
  for (const [name, value] of Object.entries({ vitrine_id, category_id, min_price, max_price })) {
    if (value !== undefined && value !== '' && Number.isNaN(Number(value))) {
      return res.status(400).json({ error: `${name} must be a number` });
    }
  }
  if (min_price && max_price && Number(min_price) > Number(max_price)) {
    return res.status(400).json({ error: 'min_price cannot be higher than max_price' });
  }

  // 2) build the query: every value goes into a "?" placeholder, never into the SQL text (no SQL injection)
  let sql = `
    SELECT p.*, c.name AS category_name, v.name AS vitrine_name
    FROM products p
    JOIN categories c ON c.id = p.category_id
    JOIN vitrines v   ON v.id = p.vitrine_id
    WHERE v.status = 'active'`;
  const params = [];

  if (q) {
    sql += ' AND (p.name LIKE ? OR p.description LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }
  if (vitrine_id) { sql += ' AND p.vitrine_id = ?'; params.push(Number(vitrine_id)); }
  if (category_id) { sql += ' AND p.category_id = ?'; params.push(Number(category_id)); }
  if (min_price) { sql += ' AND p.price >= ?'; params.push(Number(min_price)); }
  if (max_price) { sql += ' AND p.price <= ?'; params.push(Number(max_price)); }
  if (available === '1') sql += ' AND p.is_available = 1';
  if (available === '0') sql += ' AND p.is_available = 0';

  res.json(db.prepare(sql + ' ORDER BY p.created_at DESC, p.id DESC').all(...params));
});

// GET /api/products/:id   ->  product details (+ is_favorite for a logged-in customer)
router.get('/products/:id', (req, res) => {
  const product = db.prepare(`
    SELECT p.*, c.name AS category_name, v.name AS vitrine_name,
           v.contact_phone AS vitrine_phone, v.contact_email AS vitrine_email
    FROM products p
    JOIN categories c ON c.id = p.category_id
    JOIN vitrines v   ON v.id = p.vitrine_id
    WHERE p.id = ? AND v.status = 'active'`).get(Number(req.params.id));
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const user = req.session.user;
  const saved = user && user.role === 'customer'
    && db.prepare('SELECT 1 FROM favorites WHERE user_id = ? AND product_id = ?').get(user.id, product.id);
  product.is_favorite = saved ? 1 : 0;
  res.json(product);
});

module.exports = router;
