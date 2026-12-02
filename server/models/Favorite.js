// Member 3: FAVORITE (ER: FavoriteID)
// Relationships: User 1 --Has-- 0..* Favorite, Product 1 --Appears in-- 0..* Favorite
const { mongoose } = require('../db');

const favoriteSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
}, { timestamps: true });

favoriteSchema.index({ userId: 1, productId: 1 }, { unique: true }); // a product is saved once per user

module.exports = mongoose.model('Favorite', favoriteSchema);
