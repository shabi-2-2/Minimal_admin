import "server-only";

/**
 * In-memory failed login throttling for single-instance local or single-day deployments.
 *
 * Limitations:
 * - State lives only in the current Node.js process and resets on restart.
 * - Not shared across multiple containers, workers, or serverless instances.
 */

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ACCOUNT_FAILURES = 5;
const MAX_IP_FAILURES = 15;
const MAX_TRACKED_KEYS = 2000;

interface ThrottleBucket {
  count: number;
  resetAt: number;
}

const accountBuckets = new Map<string, ThrottleBucket>();
const ipBuckets = new Map<string, ThrottleBucket>();

function pruneExpiredBuckets(store: Map<string, ThrottleBucket>, now: number): void {
  if (store.size < MAX_TRACKED_KEYS) {
    return;
  }

  for (const [key, bucket] of store.entries()) {
    if (bucket.resetAt <= now) {
      store.delete(key);
    }
  }
}

function getActiveBucket(
  store: Map<string, ThrottleBucket>,
  key: string,
  now: number
): ThrottleBucket | null {
  const bucket = store.get(key);
  if (!bucket) {
    return null;
  }
  if (bucket.resetAt <= now) {
    store.delete(key);
    return null;
  }
  return bucket;
}

function incrementBucket(
  store: Map<string, ThrottleBucket>,
  key: string,
  now: number
): void {
  pruneExpiredBuckets(store, now);
  const existing = getActiveBucket(store, key, now);
  if (existing) {
    existing.count += 1;
    return;
  }
  store.set(key, {
    count: 1,
    resetAt: now + WINDOW_MS,
  });
}

function buildAccountKey(ip: string, username: string): string {
  return `${ip}:${username.trim().toLowerCase()}`;
}

export function getClientIpFromHeaders(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  return "local";
}

export interface ThrottleStatus {
  allowed: boolean;
  retryAfterSeconds: number;
}

export function checkLoginThrottle(
  ip: string,
  username: string
): ThrottleStatus {
  const now = Date.now();
  const accountBucket = getActiveBucket(
    accountBuckets,
    buildAccountKey(ip, username),
    now
  );
  const ipBucket = getActiveBucket(ipBuckets, ip, now);

  const accountLimited =
    accountBucket !== null && accountBucket.count >= MAX_ACCOUNT_FAILURES;
  const ipLimited = ipBucket !== null && ipBucket.count >= MAX_IP_FAILURES;

  if (!accountLimited && !ipLimited) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const resetAt = Math.max(
    accountLimited && accountBucket ? accountBucket.resetAt : 0,
    ipLimited && ipBucket ? ipBucket.resetAt : 0
  );

  return {
    allowed: false,
    retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
  };
}

export function recordFailedLoginAttempt(ip: string, username: string): void {
  const now = Date.now();
  incrementBucket(accountBuckets, buildAccountKey(ip, username), now);
  incrementBucket(ipBuckets, ip, now);
}

export function clearFailedLoginAttempts(ip: string, username: string): void {
  accountBuckets.delete(buildAccountKey(ip, username));
}
