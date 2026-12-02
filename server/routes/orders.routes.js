// Member 4: FR9 requests/orders.
// A customer submits the active cart as an order. The seller moves it forward one step at a time:
//   pending -> accepted -> ready -> completed
const express = require('express');
const { mongoose, isId } = require('../db');
const Cart = require('../models/Cart');
const CartItem = require('../models/CartItem');
const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const Product = require('../models/Product');
const Vitrine = require('../models/Vitrine');
const User = require('../models/User');
const { requireRole, loadMyVitrine } = require('../middleware/auth');

const router = express.Router();

const PREVIOUS_STATUS = { accepted: 'pending', ready: 'accepted', completed: 'ready' }; // the only allowed moves

// Adds each order's items (with the product name) to a list of orders
async function withItems(orders) {
  const items = await OrderItem.find({ orderId: { $in: orders.map((o) => o._id) } });
  const products = await Product.find({ _id: { $in: items.map((i) => i.productId) } });
  const productById = Object.fromEntries(products.map((p) => [p.id, p]));
  return orders.map((order) => ({
    ...order.toJSON(),
    items: items.filter((i) => String(i.orderId) === order.id).map((i) => ({
      productId: String(i.productId),
      productName: productById[String(i.productId)]?.name || '(product removed)',
      image: productById[String(i.productId)]?.image || null,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
    })),
  }));
}

// POST /api/orders   ->  submit my active cart as a request/order (customer)
router.post('/', requireRole('customer'), async (req, res) => {
  const userId = req.session.user.id;
  const cart = await Cart.findOne({ userId, status: 'active' });
  const items = cart ? await CartItem.find({ cartId: cart._id }).populate('productId') : [];
  if (items.length === 0) return res.status(400).json({ error: 'Your cart is empty' });

  const vitrine = await Vitrine.findById(items[0].productId.vitrineId);
  const unavailable = items.filter((i) => !i.productId || i.productId.availabilityStatus !== 'available')
    .map((i) => (i.productId ? i.productId.name : 'a removed product'));
  if (unavailable.length || !vitrine || vitrine.status !== 'active') {
    return res.status(409).json({ error: `No longer available: ${unavailable.join(', ') || 'this vitrine'}. Remove it from your cart first.` });
  }

  const totalAmount = Math.round(items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0) * 100) / 100;

  // ONE transaction: create the order + its items, and close the cart (all or nothing)
  let orderId;
  await mongoose.connection.transaction(async (session) => {
    const [order] = await Order.create([{ userId, vitrineId: vitrine._id, totalAmount }], { session });
    await OrderItem.create(items.map((i) => ({
      orderId: order._id, productId: i.productId._id, quantity: i.quantity, unitPrice: i.unitPrice,
    })), { session, ordered: true });
    cart.status = 'submitted';
    await cart.save({ session });
    orderId = order._id;
  });

  const [order] = await withItems([await Order.findById(orderId)]);
  res.status(201).json(order);
});

// GET /api/orders/my   ->  my orders and their status (customer)
router.get('/my', requireRole('customer'), async (req, res) => {
  const orders = await Order.find({ userId: req.session.user.id }).sort({ orderDate: -1 });
  const vitrines = await Vitrine.find({ _id: { $in: orders.map((o) => o.vitrineId) } });
  const vitrineName = Object.fromEntries(vitrines.map((v) => [v.id, v.name]));
  const list = await withItems(orders);
  res.json(list.map((o) => ({ ...o, vitrineName: vitrineName[String(o.vitrineId)] || '' })));
});

// GET /api/orders/incoming?status=pending   ->  orders sent to MY vitrine (seller)
router.get('/incoming', requireRole('seller'), loadMyVitrine, async (req, res) => {
  const { status } = req.query;
  if (status && !Order.STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${Order.STATUSES.join(', ')}` });
  }
  const filter = { vitrineId: req.vitrine._id };
  if (status) filter.status = status;

  const orders = await Order.find(filter).sort({ orderDate: -1 });
  const customers = await User.find({ _id: { $in: orders.map((o) => o.userId) } });
  const customerById = Object.fromEntries(customers.map((u) => [u.id, u]));
  const list = await withItems(orders);
  res.json(list.map((o) => {
    const customer = customerById[String(o.userId)];
    return { ...o, customerName: customer ? customer.name : '(deleted)', customerEmail: customer ? customer.email : '' };
  }));
});

// PATCH /api/orders/:id/status   { status }   ->  move ONE step forward (seller)
router.patch('/:id/status', requireRole('seller'), loadMyVitrine, async (req, res) => {
  const { status } = req.body;
  if (!Order.STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${Order.STATUSES.join(', ')}` });
  }
  const order = isId(req.params.id) && await Order.findOne({ _id: req.params.id, vitrineId: req.vitrine._id });
  if (!order) return res.status(404).json({ error: 'Order not found' });

  // The database only changes the order if it is STILL in the previous status.
  // So a skipped step, or two sellers clicking at the same moment, can never break the flow.
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: PREVIOUS_STATUS[status] },
    { status },
    { returnDocument: 'after' },
  );
  if (!updated) {
    return res.status(409).json({ error: `An order that is "${order.status}" cannot move to "${status}"` });
  }
  const [result] = await withItems([updated]);
  res.json(result);
});

module.exports = router;
