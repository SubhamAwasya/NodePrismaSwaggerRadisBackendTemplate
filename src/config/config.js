const dotenv = require('dotenv');
const path = require('path');
const { z } = require('zod');

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env') });

const envVarsSchema = z.object({
  NODE_ENV: z.enum(['production', 'development', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string({
    required_error: 'DATABASE_URL is required for database connection',
  }),
  USE_REDIS: z.preprocess((val) => val === undefined ? true : val === 'true' || val === true, z.boolean()).default(true),
  REDIS_URL: z.string().optional(),
  AUTH_MODE: z.enum(['jwt', 'session']).default('jwt'),
  JWT_SECRET: z.string({
    required_error: 'JWT_SECRET is required to sign access tokens',
  }),
  JWT_REFRESH_SECRET: z.string({
    required_error: 'JWT_REFRESH_SECRET is required to sign refresh tokens',
  }),
  SESSION_SECRET: z.string({
    required_error: 'SESSION_SECRET is required to sign session cookies',
  }),
  JWT_ACCESS_EXPIRATION: z.string().default('15m'),
  JWT_REFRESH_EXPIRATION: z.string().default('7d'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().default('noreply@express-app.local'),
}).refine((data) => {
  if (data.USE_REDIS && !data.REDIS_URL) {
    return false;
  }
  return true;
}, {
  message: 'REDIS_URL is required when USE_REDIS is true',
  path: ['REDIS_URL'],
});

const parsed = envVarsSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Environment validation failed:', JSON.stringify(parsed.error.format(), null, 2));
  process.exit(1);
}

const envVars = parsed.data;

module.exports = {
  env: envVars.NODE_ENV,
  port: envVars.PORT,
  authMode: envVars.AUTH_MODE,
  db: {
    url: envVars.DATABASE_URL,
  },
  redis: {
    url: envVars.REDIS_URL,
    useRedis: envVars.USE_REDIS,
  },
  session: {
    secret: envVars.SESSION_SECRET,
  },
  jwt: {
    secret: envVars.JWT_SECRET,
    refreshSecret: envVars.JWT_REFRESH_SECRET,
    accessExpiration: envVars.JWT_ACCESS_EXPIRATION,
    refreshExpiration: envVars.JWT_REFRESH_EXPIRATION,
  },
  email: {
    smtp: {
      host: envVars.SMTP_HOST,
      port: envVars.SMTP_PORT,
      auth: envVars.SMTP_USER && envVars.SMTP_PASS ? {
        user: envVars.SMTP_USER,
        pass: envVars.SMTP_PASS,
      } : undefined,
    },
    from: envVars.SMTP_FROM,
  },
};
