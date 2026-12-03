require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 5001,
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/surpluskart',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientOrigins: (process.env.CLIENT_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  serverUrl: process.env.SERVER_URL || 'http://localhost:5001',
  payledger: {
    keyId: process.env.PAYLEDGER_KEY_ID || 'pl_test_dummyKeyId123',
    keySecret: process.env.PAYLEDGER_KEY_SECRET || 'dummy_key_secret',
    webhookSecret: process.env.PAYLEDGER_WEBHOOK_SECRET || 'dummy_webhook_secret',
  },
};

if (env.nodeEnv === 'production' && env.jwtSecret === 'dev-only-secret') {
  throw new Error('JWT_SECRET must be set in production');
}

module.exports = env;
