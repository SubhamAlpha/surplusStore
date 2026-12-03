const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const env = require('./config/env');
const routes = require('./routes');
const mockGateway = require('./routes/mockGateway');
const payments = require('./controllers/paymentController');
const { notFound, errorHandler } = require('./middleware/error');
const ApiError = require('./utils/ApiError');

const app = express();
app.set('trust proxy', 1); // behind Render/Netlify proxies: correct client IP for rate limiting

app.use(helmet()); // secure headers, hides X-Powered-By
app.use(
  cors({
    origin(origin, cb) {
      // allow same-origin / curl (no Origin header) and whitelisted frontends
      if (!origin || env.clientOrigins.includes(origin)) return cb(null, true);
      cb(new ApiError(403, `CORS: origin ${origin} is not allowed`));
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
if (env.nodeEnv !== 'test') app.use(morgan('dev'));

app.use(
  rateLimit({ windowMs: 15 * 60 * 1000, max: 600, standardHeaders: true, legacyHeaders: false, skip: () => env.nodeEnv === 'test' })
);

// Webhook must see the RAW body to verify the HMAC signature, so it is registered before express.json()
app.post('/api/payments/webhook', express.raw({ type: 'application/json', limit: '100kb' }), payments.webhook);

app.use(express.json({ limit: '50kb' }));
app.use(mongoSanitize()); // strips $ and . keys => blocks NoSQL operator injection

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
app.use('/api', routes);
app.use('/mock-gateway', mockGateway); // stands in for the third-party gateway

app.use(notFound);
app.use(errorHandler);

module.exports = app;
