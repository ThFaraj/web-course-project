// Member 4: FR8 cart. Customers only.
// Business rule: a cart holds products from ONE vitrine only.
// The cart's vitrine is the vitrine of the products already in it (an empty cart accepts any vitrine).
const express = require('express');
const { isId } = require('../db');
const Cart = require('../models/Cart');
const CartItem = require('../models/CartItem');
const Product = require('../models/Product');
const Vitrine = require('../models/Vitrine');
const { requireRole } = require('../middleware/auth');
const { isPositiveInt } = require('../utils/validate');

const router = express.Router();
router.use(requireRole('customer'));

// The customer's ACTIVE cart (created the first time it is needed)
async function getActiveCart(userId) {
  return (await Cart.findOne({ userId, status: 'active' })) || Cart.create({ userId });
}

// Which vitrine the cart belongs to right now (null = empty cart)
async function cartVitrineId(cartId) {
  const first = await CartItem.findOne({ cartId }).populate('productId', 'vitrineId');
  return first && first.productId ? String(first.productId.vitrineId) : null;
}

// What the cart page shows: items, line totals and the estimated total
async function cartView(userId) {
  const cart = await getActiveCart(userId);
  const items = await CartItem.find({ cartId: cart._id }).populate('productId').sort({ createdAt: 1 });
  const rows = items.filter((i) => i.productId).map((i) => ({
    productId: i.productId.id,
    name: i.productId.name,
    image: i.productId.image,
    availabilityStatus: i.productId.availabilityStatus,
    unitPrice: i.unitPrice,
    quantity: i.quantity,
    lineTotal: Math.round(i.unitPrice * i.quantity * 100) / 100,
  }));
  const vitrineId = await cartVitrineId(cart._id);
  const vitrine = vitrineId ? await Vitrine.findById(vitrineId) : null;
  const total = rows.reduce((sum, r) => sum + r.lineTotal, 0);

  return {
    id: cart.id,
    status: cart.status,
    createdAt: cart.createdAt,
    vitrine: vitrine ? { id: vitrine.id, name: vitrine.name } : null,
    items: rows,
    itemCount: rows.reduce((sum, r) => sum + r.quantity, 0),
    total: Math.round(total * 100) / 100,
  };
}

// GET /api/cart
router.get('/', async (req, res) => {
  res.json(await cartView(req.session.user.id));
});

// POST /api/cart/items   { productId, quantity }   (adds to the quantity if already in the cart)
router.post('/items', async (req, res) => {
  const { productId } = req.body;
  const quantity = req.body.quantity === undefined ? 1 : Number(req.body.quantity);
  if (!productId) return res.status(400).json({ error: 'productId is required' });
  if (!isPositiveInt(quantity)) return res.status(400).json({ error: 'Quantity must be a whole number of 1 or more' });

  const product = isId(productId) && await Product.findById(productId);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  const vitrine = await Vitrine.findById(product.vitrineId);
  if (product.availabilityStatus !== 'available' || !vitrine || vitrine.status !== 'active') {
    return res.status(409).json({ error: 'This product is not available right now' });
  }

  const cart = await getActiveCart(req.session.user.id);

  // THE SINGLE-VITRINE RULE
  const currentVitrine = await cartVitrineId(cart._id);
  if (currentVitrine && currentVitrine !== String(product.vitrineId)) {
    return res.status(409).json({
      error: 'Your cart already has products from another vitrine. Submit or empty your cart first.',
      code: 'CART_OTHER_VITRINE',
    });
  }

  const item = await CartItem.findOne({ cartId: cart._id, productId: product._id });
  if (item) {
    item.quantity += quantity;
    await item.save();
  } else {
    await CartItem.create({ cartId: cart._id, productId: product._id, quantity, unitPrice: product.price });
  }
  res.status(201).json(await cartView(req.session.user.id));
});

// PATCH /api/cart/items/:productId   { quantity }
router.patch('/items/:productId', async (req, res) => {
  const quantity = Number(req.body.quantity);
  if (!isPositiveInt(quantity)) return res.status(400).json({ error: 'Quantity must be a whole number of 1 or more' });

  const cart = await getActiveCart(req.session.user.id);
  const item = isId(req.params.productId) && await CartItem.findOne({ cartId: cart._id, productId: req.params.productId });
  if (!item) return res.status(404).json({ error: 'This product is not in your cart' });

  item.quantity = quantity;
  await item.save();
  res.json(await cartView(req.session.user.id));
});

// DELETE /api/cart/items/:productId
router.delete('/items/:productId', async (req, res) => {
  const cart = await getActiveCart(req.session.user.id);
  const result = isId(req.params.productId)
    && await CartItem.deleteOne({ cartId: cart._id, productId: req.params.productId });
  if (!result || result.deletedCount === 0) return res.status(404).json({ error: 'This product is not in your cart' });
  res.status(204).end();
});

// DELETE /api/cart   (empty the whole cart)
router.delete('/', async (req, res) => {
  const cart = await getActiveCart(req.session.user.id);
  await CartItem.deleteMany({ cartId: cart._id });
  res.status(204).end();
});

module.exports = router;
