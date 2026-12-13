const { createClient } = require("redis");

let client = null;
let connectionAttempted = false;
let customClient = null;

const getGroupBalancesCacheKey = (groupId) => `group:balances:${groupId}`;

const getActiveClient = async () => {
  if (customClient) return customClient;

  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) return null;

  if (client?.isOpen) return client;
  if (connectionAttempted) return null;

  connectionAttempted = true;

  try {
    const nextClient = createClient({
      url: redisUrl,
      socket: {
        connectTimeout: 1000,
        reconnectStrategy: false,
      },
    });

    nextClient.on("error", () => {
      // Fallback silently to MongoDB when Redis is unavailable
    });

    await nextClient.connect();
    client = nextClient;
    return client;
  } catch {
    client = null;
    return null;
  }
};

const getCache = async (key) => {
  try {
    const active = await getActiveClient();
    if (!active) return null;

    const raw = await active.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const setCache = async (key, value, ttlSeconds = 60) => {
  try {
    const active = await getActiveClient();
    if (!active) return false;

    await active.set(key, JSON.stringify(value), { EX: ttlSeconds });
    return true;
  } catch {
    return false;
  }
};

const deleteCache = async (key) => {
  try {
    const active = await getActiveClient();
    if (!active) return false;

    await active.del(key);
    return true;
  } catch {
    return false;
  }
};

const invalidateGroupCache = async (groupId) => {
  if (!groupId) return false;
  return deleteCache(getGroupBalancesCacheKey(String(groupId)));
};

const closeRedis = async () => {
  if (client?.isOpen) {
    await client.quit().catch(() => {});
  }
  client = null;
  connectionAttempted = false;
};

const setCacheClient = (mockOrClient) => {
  customClient = mockOrClient;
};

module.exports = {
  getGroupBalancesCacheKey,
  getCache,
  setCache,
  deleteCache,
  invalidateGroupCache,
  closeRedis,
  setCacheClient,
};
