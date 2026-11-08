import { expect, test } from "@playwright/test";

// No browser needed: Playwright's `request` fixture calls the gateway directly, the way an
// uptime check would. (Module 5, observability: code/observability-spec.md.)
const GATEWAY = process.env.E2E_BASE_URL ?? "http://localhost:8080";

test("E2: the public health check answers through the gateway; /metrics does not", async ({ request }) => {
  const health = await request.get(`${GATEWAY}/api/health`);
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: "ok", checks: { postgres: "ok", redis: "ok" } });

  // Only Alloy, on the Compose network, may read the services' metrics.
  const metrics = await request.get(`${GATEWAY}/metrics`);
  expect(metrics.status()).toBe(404);
});
