// Member 2: CATEGORY (ER: CategoryID, Name, Description)
// Relationship: Vitrine 1 --Contains-- 0..* Category
const { mongoose } = require('../db');

const categorySchema = new mongoose.Schema({
  vitrineId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vitrine', required: true },
  name: { type: String, required: true, trim: true, maxlength: 40 },
  description: { type: String, trim: true, maxlength: 200 },
}, { timestamps: true });

// No two categories with the same name in one vitrine ("Cakes" = "cakes": strength 2 ignores capital letters)
categorySchema.index({ vitrineId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

module.exports = mongoose.model('Category', categorySchema);
