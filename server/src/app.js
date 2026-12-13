const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoose = require('mongoose');
const env = require('./config/env');
const { notFound, errorHandler } = require('./core/errorHandler');

const authRoutes = require('./modules/auth/auth.routes');
const portfolio = require('./modules/portfolio/portfolio.routes');
const expenseRoutes = require('./modules/expenses/expenses.routes');
const studyRoutes = require('./modules/study/study.routes');
const snippetRoutes = require('./modules/snippets/snippets.routes');
const dashboardRoutes = require('./modules/dashboard/dashboard.routes');

/**
 * Builds the Express app without listening or connecting to MongoDB,
 * so tests can import it directly with Supertest.
 */
function createApp() {
  const app = express();
  if (env.trustProxy) app.set('trust proxy', env.trustProxy);

  app.use(helmet());
  app.use(express.json({ limit: '100kb' }));
  if (!env.isTest) app.use(morgan(env.isProduction ? 'combined' : 'dev'));

  // Public, read-only API (open CORS) - mounted before the restricted CORS below.
  app.use('/api/public', portfolio.publicRouter);

  app.use(cors({ origin: env.clientOrigin }));

  app.get('/api/health', (_req, res) => {
    const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
    res.json({ success: true, data: { status: 'ok', database: states[mongoose.connection.readyState] || 'unknown' } });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/portfolio', portfolio.router);
  app.use('/api/groups', expenseRoutes);
  app.use('/api/study', studyRoutes);
  app.use('/api/snippets', snippetRoutes);

  // Single-URL hosting: serve the React build and let React Router handle
  // every non-API path (deep links like /study or /p/<username> work on refresh).
  if (env.serveClient) {
    const dist = path.resolve(__dirname, '../../client/dist');
    app.use(express.static(dist));
    app.get(/^\/(?!api(\/|$)).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
