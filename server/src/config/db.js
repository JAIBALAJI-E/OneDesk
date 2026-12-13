const mongoose = require('mongoose');

/**
 * Connects Mongoose to MongoDB. Kept separate from app.js so tests
 * can connect to an in-memory database instead.
 */
async function connectDB(uri) {
  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri);
  // eslint-disable-next-line no-console
  console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  return conn;
}

async function disconnectDB() {
  await mongoose.connection.close();
}

module.exports = { connectDB, disconnectDB };
