// Member 4: CART ITEM (ER: CartItemID, Quantity, UnitPrice)
// Relationships: Cart 1 --Contains-- 0..* Cart Item, Product 1 --Added to-- 0..* Cart Item
const { mongoose } = require('../db');

const cartItemSchema = new mongoose.Schema({
  cartId: { type: mongoose.Schema.Types.ObjectId, ref: 'Cart', required: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity: { type: Number, required: true, min: 1, validate: Number.isInteger },
  unitPrice: { type: Number, required: true, min: 0 },     // the price when it was added to the cart
}, { timestamps: true });

cartItemSchema.index({ cartId: 1, productId: 1 }, { unique: true }); // same product twice = one item, bigger quantity

module.exports = mongoose.model('CartItem', cartItemSchema);
