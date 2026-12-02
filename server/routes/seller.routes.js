// Member 2: FR2 my vitrine, FR3 categories, FR4 products, FR10 seller dashboard.
// Every route is seller-only, and every query is filtered by the seller's OWN vitrine (req.vitrine._id).
// A product or category that belongs to another vitrine is simply "not found" (404).
const express = require('express');
const { isId } = require('../db');
const Vitrine = require('../models/Vitrine');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Favorite = require('../models/Favorite');
const CartItem = require('../models/CartItem');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const { requireRole, loadMyVitrine } = require('../middleware/auth');
const { missingFields, isPrice, clean } = require('../utils/validate');

const router = express.Router();
router.use(requireRole('seller'));

const CASE_INSENSITIVE = { locale: 'en', strength: 2 }; // "Cakes" and "cakes" count as the same name

/* ===================== FR2: My vitrine ===================== */

function vitrineFields(body) {
  return {
    name: clean(body.name),
    description: clean(body.description),
    logo: clean(body.logo),
    contactInfo: clean(body.contactInfo),
    status: body.status || 'active',
  };
}

function vitrineError(body) {
  if (!clean(body.name)) return 'Vitrine name is required';
  if (body.status && !['active', 'inactive'].includes(body.status)) return 'Status must be active or inactive';
  return null;
}

// GET /api/seller/vitrine   (+ pendingOrders: the number shown next to "Requests" in the sidebar)
router.get('/vitrine', loadMyVitrine, async (req, res) => {
  const pendingOrders = await Order.countDocuments({ vitrineId: req.vitrine._id, status: 'pending' });
  res.json({ ...req.vitrine.toJSON(), pendingOrders });
});

// POST /api/seller/vitrine   { name, description, logo, contactInfo, status }
router.post('/vitrine', async (req, res) => {
  const error = vitrineError(req.body);
  if (error) return res.status(400).json({ error });

  // The ER allows a seller many vitrines; the app keeps it to ONE per seller
  if (await Vitrine.exists({ sellerId: req.session.user.id })) {
    return res.status(409).json({ error: 'You already have a vitrine' });
  }
  const vitrine = await Vitrine.create({ sellerId: req.session.user.id, ...vitrineFields(req.body) });
  res.status(201).json(vitrine);
});

// PUT /api/seller/vitrine   (full update: send every field)
router.put('/vitrine', loadMyVitrine, async (req, res) => {
  const error = vitrineError(req.body);
  if (error) return res.status(400).json({ error });
  req.vitrine.set(vitrineFields(req.body));
  await req.vitrine.save(); // save() runs the schema rules (maxlength, enum ...)
  res.json(req.vitrine);
});

/* ===================== FR3: Categories ===================== */

// GET /api/seller/categories   ->  [{ id, vitrineId, name, description, productCount }]
router.get('/categories', loadMyVitrine, async (req, res) => {
  const categories = await Category.find({ vitrineId: req.vitrine._id }).collation(CASE_INSENSITIVE).sort({ name: 1 });
  const counts = await Product.aggregate([
    { $match: { vitrineId: req.vitrine._id } },
    { $group: { _id: '$categoryId', n: { $sum: 1 } } },
  ]);
  const countOf = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  res.json(categories.map((c) => ({ ...c.toJSON(), productCount: countOf[c.id] || 0 })));
});

// POST /api/seller/categories   { name, description }
router.post('/categories', loadMyVitrine, async (req, res) => {
  const name = clean(req.body.name);
  if (!name) return res.status(400).json({ error: 'Category name is required' });

  const duplicate = await Category.findOne({ vitrineId: req.vitrine._id, name }).collation(CASE_INSENSITIVE);
  if (duplicate) return res.status(409).json({ error: 'You already have a category with this name' });

  const category = await Category.create({ vitrineId: req.vitrine._id, name, description: clean(req.body.description) });
  res.status(201).json({ ...category.toJSON(), productCount: 0 });
});

// PUT /api/seller/categories/:id   { name, description }
router.put('/categories/:id', loadMyVitrine, async (req, res) => {
  const name = clean(req.body.name);
  if (!name) return res.status(400).json({ error: 'Category name is required' });

  const category = isId(req.params.id) && await Category.findOne({ _id: req.params.id, vitrineId: req.vitrine._id });
  if (!category) return res.status(404).json({ error: 'Category not found' });

  const duplicate = await Category.findOne({ vitrineId: req.vitrine._id, name, _id: { $ne: category._id } }).collation(CASE_INSENSITIVE);
  if (duplicate) return res.status(409).json({ error: 'You already have a category with this name' });

  category.set({ name, description: clean(req.body.description) });
  await category.save();
  res.json(category);
});

// DELETE /api/seller/categories/:id
router.delete('/categories/:id', loadMyVitrine, async (req, res) => {
  const category = isId(req.params.id) && await Category.findOne({ _id: req.params.id, vitrineId: req.vitrine._id });
  if (!category) return res.status(404).json({ error: 'Category not found' });

  const used = await Product.countDocuments({ categoryId: category._id });
  if (used > 0) {
    return res.status(409).json({ error: `This category still has ${used} product(s). Move or delete them first.` });
  }
  await category.deleteOne();
  res.status(204).end();
});

/* ===================== FR4: Products / services ===================== */

async function productError(body, vitrineId) {
  const missing = missingFields(body, ['name', 'price', 'categoryId']);
  if (missing.length) return `Missing fields: ${missing.join(', ')}`;
  if (!isPrice(body.price)) return 'Price must be a number of 0 or more';
  if (body.availabilityStatus && !['available', 'unavailable'].includes(body.availabilityStatus)) {
    return 'Availability must be available or unavailable';
  }
  const ownCategory = isId(body.categoryId) && await Category.exists({ _id: body.categoryId, vitrineId });
  if (!ownCategory) return 'Choose one of your own categories';
  return null;
}

function productFields(body) {
  return {
    categoryId: body.categoryId,
    name: clean(body.name),
    description: clean(body.description),
    image: clean(body.image),
    price: Number(body.price),
    availabilityStatus: body.availabilityStatus || 'available',
  };
}

// GET /api/seller/products   ->  my products, each with its categoryName
router.get('/products', loadMyVitrine, async (req, res) => {
  const products = await Product.find({ vitrineId: req.vitrine._id }).populate('categoryId', 'name').sort({ createdAt: -1 });
  res.json(products.map((p) => {
    const json = p.toJSON();
    return { ...json, categoryId: p.categoryId ? p.categoryId.id : null, categoryName: p.categoryId ? p.categoryId.name : '' };
  }));
});

// GET /api/seller/products/:id   (the edit form loads one product)
router.get('/products/:id', loadMyVitrine, async (req, res) => {
  const product = isId(req.params.id) && await Product.findOne({ _id: req.params.id, vitrineId: req.vitrine._id });
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json(product);
});

// POST /api/seller/products   { name, description, image, categoryId, price, availabilityStatus }
router.post('/products', loadMyVitrine, async (req, res) => {
  const error = await productError(req.body, req.vitrine._id);
  if (error) return res.status(400).json({ error });
  const product = await Product.create({ vitrineId: req.vitrine._id, ...productFields(req.body) });
  res.status(201).json(product);
});

// PUT /api/seller/products/:id   (full update: send every field)
router.put('/products/:id', loadMyVitrine, async (req, res) => {
  const product = isId(req.params.id) && await Product.findOne({ _id: req.params.id, vitrineId: req.vitrine._id });
  if (!product) return res.status(404).json({ error: 'Product not found' });

  const error = await productError(req.body, req.vitrine._id);
  if (error) return res.status(400).json({ error });
  product.set(productFields(req.body));
  await product.save();
  res.json(product);
});

// DELETE /api/seller/products/:id
// A product that appears in past orders is kept (orders point to it): mark it unavailable instead.
router.delete('/products/:id', loadMyVitrine, async (req, res) => {
  const product = isId(req.params.id) && await Product.findOne({ _id: req.params.id, vitrineId: req.vitrine._id });
  if (!product) return res.status(404).json({ error: 'Product not found' });

  if (await OrderItem.exists({ productId: product._id })) {
    return res.status(409).json({ error: 'This product is in past requests, so it can’t be deleted. Mark it unavailable instead.' });
  }
  await Favorite.deleteMany({ productId: product._id }); // MongoDB has no ON DELETE CASCADE:
  await CartItem.deleteMany({ productId: product._id }); // we remove the linked documents ourselves
  await product.deleteOne();
  res.status(204).end();
});

/* ===================== FR10: Seller dashboard ===================== */

// GET /api/seller/dashboard
router.get('/dashboard', loadMyVitrine, async (req, res) => {
  const vitrineId = req.vitrine._id;
  const productIds = await Product.find({ vitrineId }).distinct('_id');
  const orders = await Order.find({ vitrineId }).populate('userId', 'name').sort({ orderDate: -1 });
  const orderIds = orders.map((o) => o._id);

  const ordersByStatus = Object.fromEntries(Order.STATUSES.map((s) => [s, 0]));
  orders.forEach((o) => { ordersByStatus[o.status] += 1; });

  // items per order (for the "Items" column) and the most ordered products
  const itemsPerOrder = await OrderItem.aggregate([
    { $match: { orderId: { $in: orderIds } } },
    { $group: { _id: '$orderId', items: { $sum: '$quantity' } } },
  ]);
  const itemCountOf = Object.fromEntries(itemsPerOrder.map((r) => [String(r._id), r.items]));
  const top = await OrderItem.aggregate([
    { $match: { orderId: { $in: orderIds } } },
    { $group: { _id: '$productId', quantity: { $sum: '$quantity' } } },
    { $sort: { quantity: -1 } },
    { $limit: 3 },
  ]);
  const topNames = Object.fromEntries((await Product.find({ _id: { $in: top.map((t) => t._id) } })).map((p) => [p.id, p.name]));

  const summary = (o) => ({
    id: o.id,
    status: o.status,
    totalAmount: o.totalAmount,
    orderDate: o.orderDate,
    customerName: o.userId ? o.userId.name : '(deleted)',
    itemCount: itemCountOf[o.id] || 0,
  });

  res.json({
    vitrine: { id: req.vitrine.id, name: req.vitrine.name, status: req.vitrine.status },
    counts: {
      products: productIds.length,
      availableProducts: await Product.countDocuments({ vitrineId, availabilityStatus: 'available' }),
      categories: await Category.countDocuments({ vitrineId }),
      orders: orders.length,
      favorites: await Favorite.countDocuments({ productId: { $in: productIds } }),
    },
    ordersByStatus,
    completedOrdersValue: orders.filter((o) => o.status === 'completed').reduce((sum, o) => sum + o.totalAmount, 0),
    topProducts: top.map((t) => ({ name: topNames[String(t._id)] || '(deleted)', quantity: t.quantity })),
    pendingOrders: orders.filter((o) => o.status === 'pending').slice(0, 3).map(summary), // the green card
    recentOrders: orders.slice(0, 5).map(summary),                                         // the "Recent requests" table
  });
});

module.exports = router;
