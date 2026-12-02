// Member 1: USER (ER: UserID, Name, Email, Password, Role)
const { mongoose } = require('../db');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },                 // a bcrypt hash, never the real password
  role: { type: String, required: true, enum: ['customer', 'seller', 'admin'] },
}, {
  timestamps: true,
  toJSON: { // never send the password hash to the browser
    virtuals: true,
    versionKey: false,
    transform: (doc, ret) => { delete ret._id; delete ret.password; return ret; },
  },
});

module.exports = mongoose.model('User', userSchema);
