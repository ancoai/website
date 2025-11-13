const userRequests = new Map();
const ipRequests = new Map();
const activeStreams = new Map();

function prune(map, windowMs) {
  const now = Date.now();
  for (const [key, hits] of map.entries()) {
    const filtered = hits.filter((ts) => now - ts < windowMs);
    if (filtered.length === 0) {
      map.delete(key);
    } else {
      map.set(key, filtered);
    }
  }
}

export function createRateLimiter(getConfig) {
  return function rateLimiter(req, res, next) {
    const cfg = getConfig();
    const perMinute = cfg.per_minute ?? 30;
    const ipPerMinute = cfg.ip_per_minute ?? 120;
    const concurrentStreams = cfg.concurrent_streams ?? 3;
    const windowMs = 60 * 1000;

    const now = Date.now();

    prune(ipRequests, windowMs);
    const ipKey = req.ip;
    const ipHits = ipRequests.get(ipKey) || [];
    if (ipHits.length >= ipPerMinute) {
      return res.status(429).json({ error: 'rate_limited_ip' });
    }
    ipHits.push(now);
    ipRequests.set(ipKey, ipHits);

    if (req.session && req.session.user) {
      prune(userRequests, windowMs);
      const userKey = `u:${req.session.user.id}`;
      const hits = userRequests.get(userKey) || [];
      if (hits.length >= perMinute) {
        return res.status(429).json({ error: 'rate_limited' });
      }
      hits.push(now);
      userRequests.set(userKey, hits);

      const active = activeStreams.get(userKey) || 0;
      if (active >= concurrentStreams) {
        return res.status(429).json({ error: 'stream_limit' });
      }
      activeStreams.set(userKey, active + 1);
      res.on('close', () => {
        const current = activeStreams.get(userKey) || 0;
        if (current <= 1) {
          activeStreams.delete(userKey);
        } else {
          activeStreams.set(userKey, current - 1);
        }
      });
    }

    next();
  };
}
