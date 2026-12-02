// Member 2: VITRINE (ER: VitrineID, Name, Description, Logo, ContactInfo, Status)
// Relationship: User 1 --Creates-- 0..* Vitrine. The app allows ONE vitrine per seller (checked in seller.routes.js).
const { mongoose } = require('../db');

const vitrineSchema = new mongoose.Schema({
  sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  description: { type: String, trim: true, maxlength: 300 },
  logo: { type: String, trim: true },                          // an image URL
  contactInfo: { type: String, trim: true, maxlength: 200 },   // phone, email, or both
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { timestamps: true });

module.exports = mongoose.model('Vitrine', vitrineSchema);
