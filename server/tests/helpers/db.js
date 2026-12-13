const mongoose = require('mongoose');

/**
 * Test database lifecycle.
 * By default spins up a throwaway in-memory MongoDB (mongodb-memory-server).
 * Set MONGO_URI_TEST to run against an existing server instead, e.g. in CI.
 */
let memoryServer;

async function connect() {
  let uri = process.env.MONGO_URI_TEST;
  if (!uri) {
    // Required lazily so the dependency is only needed when actually used.
    // eslint-disable-next-line global-require
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri();
  }
  // A unique database per test file keeps files independent.
  const dbName = `onedesk_test_${process.pid}_${Date.now()}`;
  await mongoose.connect(uri, { dbName });
  await mongoose.connection.syncIndexes();
}

async function clear() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}

async function close() {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  if (memoryServer) await memoryServer.stop();
}

module.exports = { connect, clear, close };
