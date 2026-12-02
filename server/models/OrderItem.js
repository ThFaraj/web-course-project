// Member 4: ORDER ITEM (ER: OrderItemID, Quantity, UnitPrice)
// Relationships: Order 1 --Contains-- 1..* Order Item, Product 1 --Included in-- 0..* Order Item
const { mongoose } = require('../db');

const orderItemSchema = new mongoose.Schema({
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true, min: 0 },     // the price the customer agreed to
});

module.exports = mongoose.model('OrderItem', orderItemSchema);
