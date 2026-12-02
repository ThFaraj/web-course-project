// Member 2: PRODUCT (ER: ProductID, Name, Description, Image, Price, AvailabilityStatus)
// Relationships: Vitrine 1 --Displays-- 0..* Product, Category 1 --Classifies-- 0..* Product
const { mongoose } = require('../db');

const productSchema = new mongoose.Schema({
  vitrineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vitrine', required: true, index: true },
  categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, trim: true, maxlength: 500 },
  image: { type: String, trim: true },                         // an image URL
  price: { type: Number, required: true, min: 0 },
  availabilityStatus: { type: String, enum: ['available', 'unavailable'], default: 'available' },
}, { timestamps: true });

module.exports = mongoose.model('Product', productSchema);
