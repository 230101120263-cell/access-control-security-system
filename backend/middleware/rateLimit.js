const createRateLimiter = ({ windowMs = 15 * 60 * 1000, maxRequests = 100, keyPrefix = 'default' } = {}) => {
  const requestStore = new Map();

  return (req, res, next) => {
    const ip = req.ip || req.connection?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();

    const existing = requestStore.get(key) || {
      count: 0,
      resetAt: now + windowMs
    };

    if (now > existing.resetAt) {
      existing.count = 0;
      existing.resetAt = now + windowMs;
    }

    existing.count += 1;
    requestStore.set(key, existing);

    if (existing.count > maxRequests) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please try again later.'
      });
    }

    next();
  };
};

module.exports = {
  createRateLimiter
};
