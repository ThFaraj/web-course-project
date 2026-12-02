// Member 4: ORDER = the request (ER: OrderID, OrderDate, Status, TotalAmount)
// Relationships: User 1 --Submits-- 0..* Order, Vitrine 1 --Receives-- 0..* Order
const { mongoose } = require('../db');

const STATUSES = ['pending', 'accepted', 'ready', 'completed'];

const orderSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  vitrineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vitrine', required: true, index: true },
  status: { type: String, enum: STATUSES, default: 'pending' },
  totalAmount: { type: Number, required: true, min: 0 },
  orderDate: { type: Date, default: Date.now },
}, { timestamps: true });

const Order = mongoose.model('Order', orderSchema);
Order.STATUSES = STATUSES;
module.exports = Order;
