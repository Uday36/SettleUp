const { createClient } = require("redis");

let client = null;
let lastAttemptAt = 0;
let customClient = null;
const RETRY_COOLDOWN_MS = 60 * 1000;

const getGroupBalancesCacheKey = (groupId) => `group:balances:${groupId}`;
const getUserVersionKey = (userId) => `user:ver:${userId}`;
const getUserDashboardCacheKey = (userId, version) =>
  `dashboard:${userId}:v${version}`;
const getUserGroupsCacheKey = (userId, version, queryKey) =>
  `groups:${userId}:v${version}:${queryKey}`;
const getUserActivityCacheKey = (userId, version, page, limit) =>
  `activity:${userId}:v${version}:p${page}:l${limit}`;

const getActiveClient = async () => {
  if (customClient) return customClient;

  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) return null;

  if (client?.isOpen) return client;
  if (lastAttemptAt && Date.now() - lastAttemptAt < RETRY_COOLDOWN_MS) {
    return null;
  }

  lastAttemptAt = Date.now();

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
    nextClient.on("end", () => {
      if (client === nextClient) {
        client = null;
      }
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

const getUserCacheVersion = async (userId) => {
  if (!userId) return null;

  try {
    const active = await getActiveClient();
    if (!active) return null;

    const version = await active.get(getUserVersionKey(String(userId)));
    // Default to "0" so the first INCR ("1") never collides with initial reads
    return version || "0";
  } catch {
    return null;
  }
};

const invalidateUsersCache = async (userIds = []) => {
  const uniqueIds = [...new Set(userIds.filter(Boolean).map(String))];
  if (uniqueIds.length === 0) return false;

  try {
    const active = await getActiveClient();
    if (!active) return false;

    await Promise.all(
      uniqueIds.map(async (id) => {
        const key = getUserVersionKey(id);
        if (typeof active.incr === "function") {
          await active.incr(key);
          if (typeof active.expire === "function") {
            await active.expire(key, 3600);
          }
        } else {
          const current = Number(await active.get(key)) || 0;
          await active.set(key, String(current + 1), { EX: 3600 });
        }
      })
    );
    return true;
  } catch {
    return false;
  }
};

const invalidateGroupCache = async (groupId) => {
  if (!groupId) return false;
  return deleteCache(getGroupBalancesCacheKey(String(groupId)));
};

const invalidateGroupAndMembersCache = async (group) => {
  if (!group) return false;
  const memberIds = (group.members || []).map(
    (member) => member.user?._id || member.user
  );
  await Promise.all([
    invalidateGroupCache(group._id),
    invalidateUsersCache(memberIds),
  ]);
  return true;
};

const closeRedis = async () => {
  if (client?.isOpen) {
    await client.quit().catch(() => {});
  }
  client = null;
  lastAttemptAt = 0;
};

const setCacheClient = (mockOrClient) => {
  customClient = mockOrClient;
};

module.exports = {
  getGroupBalancesCacheKey,
  getUserDashboardCacheKey,
  getUserGroupsCacheKey,
  getUserActivityCacheKey,
  getUserCacheVersion,
  getCache,
  setCache,
  deleteCache,
  invalidateUsersCache,
  invalidateGroupCache,
  invalidateGroupAndMembersCache,
  closeRedis,
  setCacheClient,
};
