/* eslint-disable no-console */
/**
 * Zero-install demo: runs the real API against a throwaway in-memory MongoDB
 * (mongodb-memory-server), pre-loaded with demo data. Nothing to install or configure.
 *
 *   npm run demo        (from the repo root: starts this + the React app)
 *
 * Data lives only while the process runs. For persistent data use `npm run dev`
 * with a real MONGO_URI. The first run downloads a MongoDB binary (~100 MB, cached).
 * Set DEMO_MONGO_URI to use an existing server instead of the in-memory one.
 */
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const createApp = require('./app');
const { seedDemoData } = require('./seed');

async function startDemo() {
  let memoryServer;
  let uri = process.env.DEMO_MONGO_URI;

  if (!uri) {
    console.log('Starting an in-memory MongoDB for the demo (first run downloads it, please wait)...');
    // eslint-disable-next-line global-require
    const { MongoMemoryServer } = require('mongodb-memory-server');
    // The smallest WiredTiger cache MongoDB accepts (0.25 GB) keeps memory low on free hosting tiers.
    memoryServer = await MongoMemoryServer.create({ instance: { args: ['--wiredTigerCacheSizeGB', '0.25'] } });
    uri = memoryServer.getUri('onedesk-demo');
  }

  await connectDB(uri);
  await seedDemoData();

  const server = createApp().listen(env.port, () => {
    const appUrl = env.serveClient ? `http://localhost:${env.port}` : 'http://localhost:5173';
    console.log(`\nOneDesk demo API on http://localhost:${env.port}`);
    console.log(`Open ${appUrl} and log in with demo@onedesk.dev / demo1234\n`);
  });

  const shutdown = () => {
    server.close(async () => {
      await disconnectDB();
      if (memoryServer) await memoryServer.stop();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startDemo().catch((err) => {
  console.error('Could not start the demo:', err.message);
  process.exit(1);
});
