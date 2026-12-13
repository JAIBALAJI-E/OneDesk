const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

/**
 * Centralised, validated configuration.
 * Every other module reads settings from here instead of process.env,
 * so a missing variable fails fast at startup rather than at request time.
 */
const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/onedesk',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // Hosting: serve the built React app (client/dist) from Express, so the whole
  // app runs on one URL, and trust N reverse-proxy hops (e.g. Render) for client IPs.
  serveClient: process.env.SERVE_CLIENT === 'true',
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
};

env.isProduction = env.nodeEnv === 'production';
env.isTest = env.nodeEnv === 'test';

if (!env.jwtSecret) {
  if (env.isProduction) {
    throw new Error('JWT_SECRET must be set in production');
  }
  // Safe fallback for local development and tests only.
  env.jwtSecret = 'dev-only-insecure-secret-change-me';
}

module.exports = env;
