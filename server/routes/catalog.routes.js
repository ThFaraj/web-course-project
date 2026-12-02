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

// "a,b,c" -> ['a','b','c'], so a filter can hold one id or several (the search page's checkboxes)
const idList = (value) => String(value || '').split(',').map((id) => id.trim()).filter(Boolean);

// Adds categoryName, vitrineName and vitrineLogo to a list of products (2 small queries instead of one per product)
async function withNames(products) {
  const categories = await Category.find({ _id: { $in: products.map((p) => p.categoryId) } });
  const vitrines = await Vitrine.find({ _id: { $in: products.map((p) => p.vitrineId) } });
  const categoryName = Object.fromEntries(categories.map((c) => [c.id, c.name]));
  const vitrineById = Object.fromEntries(vitrines.map((v) => [v.id, v]));
  return products.map((p) => ({
    ...p.toJSON(),
    categoryName: categoryName[String(p.categoryId)] || '',
    vitrineName: vitrineById[String(p.vitrineId)]?.name || '',
    vitrineLogo: vitrineById[String(p.vitrineId)]?.logo || '',
  }));
}

// GET /api/vitrines   ->  active vitrines with productCount, categoryNames and a coverImage
// (the home page cards show the photo of the vitrine's newest product as the cover)
router.get('/vitrines', async (req, res) => {
  const vitrines = await Vitrine.find({ status: 'active' }).sort({ name: 1 });
  res.json(await Promise.all(vitrines.map(async (v) => {
    const cover = await Product.findOne({ vitrineId: v._id, image: { $nin: ['', null] } })
      .sort({ availabilityStatus: 1, createdAt: -1 }); // "available" sorts before "unavailable"
    const categories = await Category.find({ vitrineId: v._id }).sort({ name: 1 });
    return {
      ...v.toJSON(),
      productCount: await Product.countDocuments({ vitrineId: v._id }),
      categoryNames: categories.map((c) => c.name),
      coverImage: cover ? cover.image : '',
    };
  })));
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

// Checks the search filters. Returns the error message for a 400, or null when they are fine.
function filterError({ vitrineIds, categoryIds, minPrice, maxPrice, availability }) {
  if (!vitrineIds.every(isId)) return 'vitrineId is not valid';
  if (!categoryIds.every(isId)) return 'categoryId is not valid';
  for (const [name, value] of Object.entries({ minPrice, maxPrice })) {
    if (value !== undefined && value !== '' && Number.isNaN(Number(value))) return `${name} must be a number`;
  }
  if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) return 'minPrice cannot be higher than maxPrice';
  if (availability && !['available', 'unavailable'].includes(availability)) {
    return 'availability must be available or unavailable';
  }
  return null;
}

// GET /api/products?q=&vitrineId=&categoryId=&minPrice=&maxPrice=&availability=available
// vitrineId and categoryId take one id or several, separated by commas: ?categoryId=id1,id2
router.get('/products', async (req, res) => {
  const { q, minPrice, maxPrice, availability } = req.query;
  const vitrineIds = idList(req.query.vitrineId);
  const categoryIds = idList(req.query.categoryId);

  // 1) validate the filters
  const error = filterError({ vitrineIds, categoryIds, minPrice, maxPrice, availability });
  if (error) return res.status(400).json({ error });

  // 2) build ONE filter object: each filter that has a value adds one condition
  const activeIds = await Vitrine.find({ status: 'active' }).distinct('_id');
  const filter = { vitrineId: { $in: activeIds } };
  if (q) {
    const text = new RegExp(escapeRegex(String(q)), 'i');
    filter.$or = [{ name: text }, { description: text }];
  }
  if (vitrineIds.length) filter.vitrineId = { $in: activeIds.filter((id) => vitrineIds.includes(String(id))) };
  if (categoryIds.length) filter.categoryId = { $in: categoryIds };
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
