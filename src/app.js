const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const path = require('path');
const setupSwagger = require('./config/swagger');
const session = require('express-session');
const RedisStore = require('connect-redis')(session);
const redisClient = require('./config/redis');

const config = require('./config/config');
const logger = require('./config/logger');
const { errorConverter, errorHandler } = require('./middlewares/error.middleware');
const { apiLimiter } = require('./middlewares/rateLimiter');
const routes = require('./routes.js');
const ApiError = require('./utils/apiError');
const bodyLogger = require('./middlewares/logging.middleware');

// Morgan logger configuration that logs through Winston
const morgan = require('morgan');

// Register custom Morgan token to read error messages stored in res.locals
morgan.token('message', (req, res) => res.locals.errorMessage || '');

const successResponseFormat = `:method :url :status :res[content-length] - :response-time ms`;
const errorResponseFormat = `:method :url :status :res[content-length] - :response-time ms - message: :message`;

const morganSuccessHandler = morgan(successResponseFormat, {
  skip: (req, res) => res.statusCode >= 400,
  stream: { write: (message) => logger.info(message.trim()) },
});

const morganErrorHandler = morgan(errorResponseFormat, {
  skip: (req, res) => res.statusCode < 400,
  stream: { write: (message) => logger.error(message.trim()) },
});

const app = express();

// Log requests
app.use(morganSuccessHandler);
app.use(morganErrorHandler);

// Set security HTTP headers
app.use(helmet({ contentSecurityPolicy: false }));

// Parse json request body
app.use(express.json());

// Parse urlencoded request body
app.use(express.urlencoded({ extended: true }));

// Custom body and response logging for development
app.use(bodyLogger);

// Gzip compression
app.use(compression());

// Enable CORS with credentials support (allowing cookies to be sent from custom dev ports)
app.use(
  cors({
    origin: function (origin, callback) {
      callback(null, true);
    },
    credentials: true,
  })
);
app.options('*', cors());

// Serve static uploads
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Serve playground testing client
app.use('/client', express.static(path.join(__dirname, '../frontend')));

// Trust proxy in production
if (config.env === 'production') {
  app.set('trust proxy', 1);
}

// Session configuration (use Redis if enabled, fallback to Memory if disabled)
const sessionOptions = {
  secret: config.session.secret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: config.env === 'production',
    httpOnly: true,
    maxAge: 1000 * 60 * 60 * 24, // 24 hours
    sameSite: 'lax',
  },
};

if (config.redis.useRedis) {
  const redisStore = new RedisStore({
    client: redisClient,
    prefix: 'sess:',
  });
  sessionOptions.store = redisStore;
  logger.info('Session Store: Redis');
} else {
  logger.info('Session Store: Memory (Redis disabled)');
}

const sessionMiddleware = session(sessionOptions);
app.use(sessionMiddleware);
app.sessionMiddleware = sessionMiddleware;

// Initialize Swagger Documentation & Subgroup Selector
setupSwagger(app);

// Global API rate limiting
if (config.env === 'production') {
  app.use('/api', apiLimiter);
}

// API v1 Routes
app.use('/api/v1', routes);

// Base route for sanity check
app.get('/', (req, res) => {
  res.status(200).json({
    name: 'Express JS + Prisma API Server',
    status: 'Running',
    docs: '/api-docs',
    timestamp: new Date(),
  });
});

// Send back 404 error for any unknown api request
app.use((req, res, next) => {
  next(new ApiError(404, 'Endpoint not found.'));
});

// Convert error to ApiError if needed
app.use(errorConverter);

// Handle error
app.use(errorHandler);

module.exports = app;
