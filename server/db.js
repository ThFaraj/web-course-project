// Member 1: connects to MongoDB (Atlas) with Mongoose.
// The connection string comes from the .env file:  MONGODB_URI=mongodb+srv://...
const mongoose = require('mongoose');

// Every document sent to the browser looks the same: "id" instead of "_id", no "__v".
mongoose.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret) => { delete ret._id; return ret; },
});

async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is missing. Copy .env.example to .env and paste your MongoDB Atlas connection string.');
    process.exit(1);
  }
  await mongoose.connect(uri);
  console.log(`Connected to MongoDB (database "${mongoose.connection.name}")`);
}

// true if the text is a valid MongoDB id (24 hex characters). Used to answer 400/404 instead of crashing.
const isId = (value) => mongoose.isValidObjectId(value) && String(value).length === 24;

module.exports = { mongoose, connectDB, isId };
