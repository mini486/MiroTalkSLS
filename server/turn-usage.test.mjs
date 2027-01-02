import assert from "node:assert/strict";
import test from "node:test";
import { getTurnUsage, resetTurnUsageCacheForTests, TURN_USAGE_LIMIT_BYTES } from "./turn-usage.mjs";

test("turn usage aggregates egress bytes for the current UTC month", async () => {
  resetTurnUsageCacheForTests();
  let request;
  const result = await getTurnUsage({
    accountId: "account-id",
    apiToken: "test-token",
    now: Date.parse("2027-01-02T12:00:00.000Z"),
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => ({ data: { viewer: { accounts: [{ callsTurnUsageAdaptiveGroups: [{ sum: { egressBytes: 500_000_000_000 } }] }] } } }) };
    },
  });
  assert.equal(result.usedBytes, 500_000_000_000);
  assert.equal(result.limitBytes, TURN_USAGE_LIMIT_BYTES);
  assert.equal(result.blocked, false);
  assert.equal(result.month, "2027-01");
  assert.equal(request.url, "https://api.cloudflare.com/client/v4/graphql");
  assert.match(request.options.body, /2027-01-01T00:00:00.000Z/);
});

test("turn usage blocks at the configured limit", async () => {
  resetTurnUsageCacheForTests();
  const result = await getTurnUsage({
    accountId: "account-id",
    apiToken: "test-token",
    now: Date.parse("2027-02-01T00:00:00.000Z"),
    fetchImpl: async () => ({ ok: true, json: async () => ({ data: { viewer: { accounts: [{ callsTurnUsageAdaptiveGroups: [{ sum: { egressBytes: TURN_USAGE_LIMIT_BYTES } }] }] } } }) }),
  });
  assert.equal(result.blocked, true);
  assert.equal(result.percent, 100);
});

test("turn usage fails closed when Cloudflare analytics is unavailable", async () => {
  resetTurnUsageCacheForTests();
  await assert.rejects(
    getTurnUsage({ accountId: "account-id", apiToken: "test-token", fetchImpl: async () => ({ ok: false, status: 503 }) }),
    /HTTP 503/,
  );
});
