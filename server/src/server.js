const app = require('./app');
const env = require('./config/env');
const connectDB = require('./config/db');

(async () => {
  try {
    await connectDB();
    app.listen(env.port, () => console.log(`API listening on :${env.port} (${env.nodeEnv})`));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
})();
