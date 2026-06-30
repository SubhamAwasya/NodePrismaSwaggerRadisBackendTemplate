const logger = require('../config/logger');
const config = require('../config/config');

/**
 * Recursively scans and trims string values in an object if they exceed maxLen.
 */
const trimLongValues = (obj, maxLen = 100) => {
  if (obj === null || obj === undefined) return obj;

  if (typeof obj === 'string') {
    if (obj.length > maxLen) {
      return obj.substring(0, maxLen) + '... (truncated)';
    }
    return obj;
  }

  if (Array.isArray(obj)) {
    return obj.map((item) => trimLongValues(item, maxLen));
  }

  if (typeof obj === 'object') {
    const trimmed = {};
    for (const key in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, key)) {
        trimmed[key] = trimLongValues(obj[key], maxLen);
      }
    }
    return trimmed;
  }

  return obj;
};

// ANSI color helpers
const colorize = (val, colorCode) => `\x1b[${colorCode}m${val}\x1b[0m`;

const colorizeValue = (val) => {
  if (val === null) return colorize('null', '35'); // Magenta
  if (typeof val === 'boolean') return colorize(val, '35'); // Magenta
  if (typeof val === 'number') return colorize(val, '33'); // Yellow
  if (typeof val === 'string') return colorize(`"${val}"`, '32'); // Green
  return val;
};

/**
 * Format and colorize JSON objects for dev console output.
 */
const formatAndColorizeJSON = (obj, indent = 2) => {
  const trimmed = trimLongValues(obj);

  const formatValue = (value, depth = 0) => {
    const spaces = ' '.repeat((depth + 1) * indent);
    const parentSpaces = ' '.repeat(depth * indent);

    if (value === null || typeof value !== 'object') {
      return colorizeValue(value);
    }

    if (Array.isArray(value)) {
      if (value.length === 0) return '[]';
      const items = value.map((item) => formatValue(item, depth + 1)).join(',\n' + spaces);
      return `[\n${spaces}${items}\n${parentSpaces}]`;
    }

    const keys = Object.keys(value);
    if (keys.length === 0) return '{}';
    const lines = keys.map((key) => {
      const coloredKey = colorize(`"${key}"`, '36'); // Cyan keys
      const formattedVal = formatValue(value[key], depth + 1);
      return `${coloredKey}: ${formattedVal}`;
    });
    return `{\n${spaces}${lines.join(',\n' + spaces)}\n${parentSpaces}}`;
  };

  return formatValue(trimmed);
};

/**
 * Express middleware to log request and response bodies in development.
 */
const bodyLogger = (req, res, next) => {
  if (config.env !== 'development') {
    return next();
  }

  const isDocOrStatic = req.originalUrl.startsWith('/api-docs') || req.originalUrl.startsWith('/uploads');
  if (isDocOrStatic) {
    return next();
  }

  // Intercept response send to capture payload
  const originalSend = res.send;
  let responseBody = '';

  res.send = function (chunk) {
    responseBody = chunk;
    return originalSend.apply(this, arguments);
  };

  res.on('finish', () => {
    // Log Request Body
    if (req.body && Object.keys(req.body).length > 0) {
      try {
        const coloredReqBody = formatAndColorizeJSON(req.body);
        logger.info(`Request (${req.method} ${req.originalUrl}):\n${coloredReqBody}`);
      } catch (err) {
        logger.error('Error logging request body:', err);
      }
    }

    // Log Response Body
    if (responseBody) {
      try {
        let jsonResponse = responseBody;
        if (typeof responseBody === 'string') {
          try {
            jsonResponse = JSON.parse(responseBody);
          } catch (e) {
            // Keep original string if not valid JSON
          }
        }

        if (typeof jsonResponse === 'object' && jsonResponse !== null) {
          const coloredResBody = formatAndColorizeJSON(jsonResponse);
          logger.info(`Response (${res.statusCode}):\n${coloredResBody}`);
        } else {
          // Log raw text if not JSON object
          const rawString = String(responseBody);
          const trimmedRaw = rawString.length > 200 ? rawString.substring(0, 200) + '... (truncated)' : rawString;
          logger.info(`Response (${res.statusCode}): ${trimmedRaw}`);
        }
      } catch (err) {
        logger.error('Error logging response body:', err);
      }
    }
    
    // Add separator line between HTTP request transaction blocks in console
    logger.info('\x1b[90m' + '─'.repeat(80) + '\x1b[0m');
  });

  next();
};

module.exports = bodyLogger;
