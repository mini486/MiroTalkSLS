export const TURN_USAGE_LIMIT_BYTES = 800_000_000_000;
const CACHE_TTL_MS = 30_000;

let cachedUsage = null;
let cachedAt = 0;
let pendingRequest = null;

function monthStartUtc(now) {
  const date = new Date(now);
  date.setUTCDate(1);
  date.setUTCHours(0, 0, 0, 0);
  return date.toISOString();
}

export async function getTurnUsage({
  accountId,
  apiToken,
  now = Date.now(),
  fetchImpl = fetch,
} = {}) {
  if (!accountId || !apiToken) throw new Error("Cloudflare TURN analytics is not configured.");
  if (cachedUsage && now - cachedAt < CACHE_TTL_MS) return cachedUsage;
  if (pendingRequest) return pendingRequest;

  pendingRequest = (async () => {
    const from = monthStartUtc(now);
    const to = new Date(now).toISOString();
    const query = `query {
      viewer {
        accounts(filter: { accountTag: ${JSON.stringify(accountId)} }) {
          callsTurnUsageAdaptiveGroups(
            limit: 1
            filter: { date_geq: ${JSON.stringify(from)}, date_leq: ${JSON.stringify(to)} }
          ) {
            sum { egressBytes }
          }
        }
      }
    }`;

    const response = await fetchImpl("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Cloudflare analytics returned HTTP ${response.status}.`);
    const payload = await response.json();
    if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
      throw new Error("Cloudflare analytics query failed.");
    }
    const groups = payload?.data?.viewer?.accounts?.[0]?.callsTurnUsageAdaptiveGroups;
    if (!Array.isArray(groups)) throw new Error("Cloudflare analytics returned an unexpected response.");
    const usedBytes = groups.reduce((total, group) => {
      const value = Number(group?.sum?.egressBytes ?? 0);
      if (!Number.isFinite(value) || value < 0) throw new Error("Cloudflare returned invalid usage data.");
      return total + value;
    }, 0);
    const result = {
      usedBytes,
      limitBytes: TURN_USAGE_LIMIT_BYTES,
      percent: Math.min(100, (usedBytes / TURN_USAGE_LIMIT_BYTES) * 100),
      blocked: usedBytes >= TURN_USAGE_LIMIT_BYTES,
      month: from.slice(0, 7),
      updatedAt: new Date(now).toISOString(),
    };
    cachedUsage = result;
    cachedAt = now;
    return result;
  })();

  try {
    return await pendingRequest;
  } finally {
    pendingRequest = null;
  }
}

export function resetTurnUsageCacheForTests() {
  cachedUsage = null;
  cachedAt = 0;
  pendingRequest = null;
}
