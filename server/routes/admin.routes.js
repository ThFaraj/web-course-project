// Member 1: FR1 + FR10 administrator: platform overview (monitor) and vitrine status (manage). Admin only.
const express = require('express');
const { isId } = require('../db');
const User = require('../models/User');
const Vitrine = require('../models/Vitrine');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireRole('admin')); // every route in this file is admin-only

// GET /api/admin/dashboard
router.get('/dashboard', async (req, res) => {
  // { pending: 0, accepted: 0, ready: 0, completed: 0 } filled from one GROUP BY-style aggregation
  const ordersByStatus = Object.fromEntries(Order.STATUSES.map((s) => [s, 0]));
  for (const row of await Order.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }])) {
    ordersByStatus[row._id] = row.n;
  }
  const [completed] = await Order.aggregate([
    { $match: { status: 'completed' } },
    { $group: { _id: null, value: { $sum: '$totalAmount' } } },
  ]);

  const vitrines = await Vitrine.find().populate('sellerId', 'name').sort({ name: 1 });
  const vitrineRows = await Promise.all(vitrines.map(async (v) => ({
    id: v.id,
    name: v.name,
    status: v.status,
    sellerName: v.sellerId ? v.sellerId.name : '(deleted)',
    productCount: await Product.countDocuments({ vitrineId: v._id }),
    orderCount: await Order.countDocuments({ vitrineId: v._id }),
  })));
  vitrineRows.sort((a, b) => b.orderCount - a.orderCount);

  res.json({
    counts: {
      users: await User.countDocuments(),
      customers: await User.countDocuments({ role: 'customer' }),
      sellers: await User.countDocuments({ role: 'seller' }),
      vitrines: vitrines.length,
      activeVitrines: vitrines.filter((v) => v.status === 'active').length,
      categories: await Category.countDocuments(),
      products: await Product.countDocuments(),
      orders: await Order.countDocuments(),
    },
    ordersByStatus,
    completedOrdersValue: completed ? completed.value : 0,
    vitrines: vitrineRows,
  });
});

// GET /api/admin/users
router.get('/users', async (req, res) => {
  res.json(await User.find().select('-password').sort({ createdAt: 1 }));
});

// PATCH /api/admin/vitrines/:id/status   { status: 'active' | 'inactive' }
// The admin can hide a vitrine from the platform (inactive) or show it again (active).
// An inactive vitrine disappears from browsing and search, and its products cannot be added to carts.
router.patch('/vitrines/:id/status', async (req, res) => {
  const { status } = req.body;
  if (!['active', 'inactive'].includes(status)) {
    return res.status(400).json({ error: 'Status must be active or inactive' });
  }
  const vitrine = isId(req.params.id) && await Vitrine.findById(req.params.id);
  if (!vitrine) return res.status(404).json({ error: 'Vitrine not found' });

  vitrine.status = status;
  await vitrine.save();
  res.json(vitrine);
});

module.exports = router;
