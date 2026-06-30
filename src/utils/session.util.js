const config = require('../config/config');
const redis = config.redis.useRedis ? require('../config/redis') : null;
const logger = require('../config/logger');

// In-memory sessions fallback when Redis is disabled
const memorySessions = new Map();

/**
 * Track a session ID for a specific user.
 * Stores the session ID in a Redis set keyed by user ID, or in memory if Redis is disabled.
 * @param {string|number} userId - ID of the user
 * @param {string} sessionId - Express session ID
 */
const trackSession = async (userId, sessionId) => {
  try {
    const uIdString = String(userId);
    if (!config.redis.useRedis) {
      if (!memorySessions.has(uIdString)) {
        memorySessions.set(uIdString, new Set());
      }
      memorySessions.get(uIdString).add(sessionId);
      logger.info(`Session tracked (Memory): user ID ${userId}, session ID ${sessionId}`);
      return;
    }
    const key = `user:sessions:${uIdString}`;
    await redis.sadd(key, sessionId);
    logger.info(`Session tracked (Redis): user ID ${userId}, session ID ${sessionId}`);
  } catch (error) {
    logger.error(`Error tracking session for user ${userId}:`, error);
  }
};

/**
 * Untrack a single session ID for a user.
 * @param {string|number} userId - ID of the user
 * @param {string} sessionId - Express session ID
 */
const untrackSession = async (userId, sessionId) => {
  try {
    const uIdString = String(userId);
    if (!config.redis.useRedis) {
      if (memorySessions.has(uIdString)) {
        memorySessions.get(uIdString).delete(sessionId);
      }
      logger.info(`Session untracked (Memory): user ID ${userId}, session ID ${sessionId}`);
      return;
    }
    const key = `user:sessions:${uIdString}`;
    await redis.srem(key, sessionId);
    logger.info(`Session untracked (Redis): user ID ${userId}, session ID ${sessionId}`);
  } catch (error) {
    logger.error(`Error untracking session for user ${userId}:`, error);
  }
};

/**
 * Get all active session IDs for a specific user.
 * @param {string|number} userId - ID of the user
 * @returns {Promise<string[]>} Array of session IDs
 */
const getUserSessions = async (userId) => {
  try {
    const uIdString = String(userId);
    if (!config.redis.useRedis) {
      return memorySessions.has(uIdString) ? Array.from(memorySessions.get(uIdString)) : [];
    }
    const key = `user:sessions:${uIdString}`;
    return await redis.smembers(key);
  } catch (error) {
    logger.error(`Error fetching sessions for user ${userId}:`, error);
    return [];
  }
};

/**
 * Revoke (destroy) all active Redis sessions for a user.
 * @param {string|number} userId - ID of the user
 */
const revokeUserSessions = async (userId) => {
  try {
    const uIdString = String(userId);
    const sessionIds = await getUserSessions(userId);

    if (!config.redis.useRedis) {
      // Clear our local tracking Map
      memorySessions.delete(uIdString);
      logger.info(`Revoked sessions (Memory) for user ${userId}`);
      return;
    }

    if (sessionIds.length > 0) {
      const sessionKeys = sessionIds.map((sid) => `sess:${sid}`);
      // Delete the actual sessions from Redis
      await redis.del(...sessionKeys);
      logger.info(`Revoked ${sessionIds.length} sessions (Redis) for user ${userId}`);
    }
    // Delete the set containing the session IDs
    await redis.del(`user:sessions:${uIdString}`);
  } catch (error) {
    logger.error(`Error revoking sessions for user ${userId}:`, error);
  }
};

module.exports = {
  trackSession,
  untrackSession,
  getUserSessions,
  revokeUserSessions,
};
