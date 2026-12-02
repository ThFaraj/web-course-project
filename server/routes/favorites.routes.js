// Member 3: FR7 personal favorites. Customers only.
const express = require('express');
const { isId } = require('../db');
const Favorite = require('../models/Favorite');
const Product = require('../models/Product');
const Vitrine = require('../models/Vitrine');
const { requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireRole('customer'));

// GET /api/favorites   ->  my saved products (newest first), each with its vitrineName and vitrineLogo
router.get('/', async (req, res) => {
  const favorites = await Favorite.find({ userId: req.session.user.id }).sort({ createdAt: -1 });
  const products = await Product.find({ _id: { $in: favorites.map((f) => f.productId) } });
  const vitrines = await Vitrine.find({ _id: { $in: products.map((p) => p.vitrineId) }, status: 'active' });
  const productById = Object.fromEntries(products.map((p) => [p.id, p]));
  const vitrineById = Object.fromEntries(vitrines.map((v) => [v.id, v]));

  res.json(favorites
    .map((f) => productById[String(f.productId)])
    .filter((p) => p && vitrineById[String(p.vitrineId)]) // hide products of inactive vitrines
    .map((p) => ({
      ...p.toJSON(),
      vitrineName: vitrineById[String(p.vitrineId)].name,
      vitrineLogo: vitrineById[String(p.vitrineId)].logo || '',
    })));
});

// POST /api/favorites   { productId }
router.post('/', async (req, res) => {
  const { productId } = req.body;
  if (!productId) return res.status(400).json({ error: 'productId is required' });
  if (!isId(productId) || !await Product.exists({ _id: productId })) {
    return res.status(404).json({ error: 'Product not found' });
  }

  const userId = req.session.user.id;
  if (await Favorite.exists({ userId, productId })) {
    return res.status(200).json({ productId, isFavorite: true }); // already saved: nothing new to create
  }
  await Favorite.create({ userId, productId });
  res.status(201).json({ productId, isFavorite: true });
});

// DELETE /api/favorites/:productId
router.delete('/:productId', async (req, res) => {
  const result = isId(req.params.productId)
    && await Favorite.deleteOne({ userId: req.session.user.id, productId: req.params.productId });
  if (!result || result.deletedCount === 0) return res.status(404).json({ error: 'This product is not in your favorites' });
  res.status(204).end();
});

module.exports = router;
