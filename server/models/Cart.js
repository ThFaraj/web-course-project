// Member 4: CART (ER: CartID, CreatedAt, Status)
// Relationship: User 1 --Owns-- 0..* Cart. A customer has ONE "active" cart; when it is submitted
// it becomes "submitted" (its history), and the next product goes into a new active cart.
const { mongoose } = require('../db');

const cartSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['active', 'submitted'], default: 'active' },
}, { timestamps: true }); // createdAt = the ER's CreatedAt

// At most one ACTIVE cart per customer (submitted carts are not counted)
cartSchema.index({ userId: 1 }, { unique: true, partialFilterExpression: { status: 'active' } });

module.exports = mongoose.model('Cart', cartSchema);
