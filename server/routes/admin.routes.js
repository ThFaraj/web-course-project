// Member 1: FR10 administrator dashboard (platform overview). Admin only.
const express = require('express');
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
  res.json(await User.find().sort({ createdAt: 1 })); // toJSON removes the password hash
});

module.exports = router;
