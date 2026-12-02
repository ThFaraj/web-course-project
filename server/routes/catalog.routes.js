// Member 3: FR5 browse, FR6 search and filter, FR7 product details.
// Public routes (no login needed). Only ACTIVE vitrines (and their products) are visible to the public.
const express = require('express');
const { isId } = require('../db');
const Vitrine = require('../models/Vitrine');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Favorite = require('../models/Favorite');

const router = express.Router();

// Typed text is searched as plain text, never as a pattern (".*" in the box finds ".*", not everything)
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Adds categoryName and vitrineName to a list of products (2 small queries instead of one per product)
async function withNames(products) {
  const categories = await Category.find({ _id: { $in: products.map((p) => p.categoryId) } });
  const vitrines = await Vitrine.find({ _id: { $in: products.map((p) => p.vitrineId) } });
  const categoryName = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const vitrineName = Object.fromEntries(vitrines.map((v) => [v.id, v.name]));
  return products.map((p) => ({
    ...p.toJSON(),
    categoryName: categoryName[String(p.categoryId)] || '',
    vitrineName: vitrineName[String(p.vitrineId)] || '',
  }));
}

// GET /api/vitrines   ->  active vitrines with their productCount
router.get('/vitrines', async (req, res) => {
  const vitrines = await Vitrine.find({ status: 'active' }).sort({ name: 1 });
  res.json(await Promise.all(vitrines.map(async (v) => ({
    ...v.toJSON(),
    productCount: await Product.countDocuments({ vitrineId: v._id }),
  }))));
});

// GET /api/vitrines/:id   ->  one active vitrine + its categories
router.get('/vitrines/:id', async (req, res) => {
  const vitrine = isId(req.params.id) && await Vitrine.findOne({ _id: req.params.id, status: 'active' });
  if (!vitrine) return res.status(404).json({ error: 'Vitrine not found' });

  const categories = await Category.find({ vitrineId: vitrine._id }).sort({ name: 1 });
  res.json({
    ...vitrine.toJSON(),
    categories: await Promise.all(categories.map(async (c) => ({
      ...c.toJSON(),
      productCount: await Product.countDocuments({ categoryId: c._id }),
    }))),
  });
});

// GET /api/categories?vitrineId=...   (fills the category filter on the search page)
router.get('/categories', async (req, res) => {
  const vitrines = await Vitrine.find({ status: 'active' });
  const vitrineName = Object.fromEntries(vitrines.map((v) => [v.id, v.name]));
  const filter = { vitrineId: { $in: vitrines.map((v) => v._id) } };
  if (req.query.vitrineId) {
    if (!isId(req.query.vitrineId)) return res.status(400).json({ error: 'vitrineId is not valid' });
    filter.vitrineId = req.query.vitrineId;
  }
  const categories = await Category.find(filter).sort({ name: 1 });
  res.json(categories
    .filter((c) => vitrineName[String(c.vitrineId)])
    .map((c) => ({ ...c.toJSON(), vitrineName: vitrineName[String(c.vitrineId)] })));
});

// GET /api/products?q=&vitrineId=&categoryId=&minPrice=&maxPrice=&availability=available
router.get('/products', async (req, res) => {
  const { q, vitrineId, categoryId, minPrice, maxPrice, availability } = req.query;

  // 1) validate the filters
  for (const [name, value] of Object.entries({ vitrineId, categoryId })) {
    if (value && !isId(value)) return res.status(400).json({ error: `${name} is not valid` });
  }
  for (const [name, value] of Object.entries({ minPrice, maxPrice })) {
    if (value !== undefined && value !== '' && Number.isNaN(Number(value))) {
      return res.status(400).json({ error: `${name} must be a number` });
    }
  }
  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
    return res.status(400).json({ error: 'minPrice cannot be higher than maxPrice' });
  }
  if (availability && !['available', 'unavailable'].includes(availability)) {
    return res.status(400).json({ error: 'availability must be available or unavailable' });
  }

  // 2) build ONE filter object: each filter that has a value adds one condition
  const activeIds = await Vitrine.find({ status: 'active' }).distinct('_id');
  const filter = { vitrineId: { $in: activeIds } };
  if (q) {
    const text = new RegExp(escapeRegex(String(q)), 'i');
    filter.$or = [{ name: text }, { description: text }];
  }
  if (vitrineId) filter.vitrineId = { $in: activeIds.filter((id) => String(id) === vitrineId) };
  if (categoryId) filter.categoryId = categoryId;
  if (minPrice || maxPrice) {
    filter.price = {};
    if (minPrice) filter.price.$gte = Number(minPrice);
    if (maxPrice) filter.price.$lte = Number(maxPrice);
  }
  if (availability) filter.availabilityStatus = availability;

  const products = await Product.find(filter).sort({ createdAt: -1 });
  res.json(await withNames(products));
});

// GET /api/products/:id   ->  details + the vitrine's contact + isFavorite (for a logged-in customer)
router.get('/products/:id', async (req, res) => {
  const product = isId(req.params.id) && await Product.findById(req.params.id);
  const vitrine = product && await Vitrine.findOne({ _id: product.vitrineId, status: 'active' });
  if (!product || !vitrine) return res.status(404).json({ error: 'Product not found' });

  const [details] = await withNames([product]);
  const user = req.session.user;
  details.vitrineContact = vitrine.contactInfo || '';
  details.isFavorite = Boolean(user && user.role === 'customer'
    && await Favorite.exists({ userId: user.id, productId: product._id }));
  res.json(details);
});

module.exports = router;
