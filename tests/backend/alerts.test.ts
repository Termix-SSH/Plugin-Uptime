import { describe, expect, it, vi } from "vitest";
import { createAlerts } from "../../src/backend/alerts.js";
import type { MonitorRow } from "../../src/backend/repository.js";

function monitorRow(key = "site-1"): MonitorRow {
  return {
    id: 1,
    key,
    userId: "u1",
    updatedBy: "u1",
    name: "Site",
    type: "http",
    groupName: "",
    tags: [],
    config: { url: "https://example.com" },
    sealed: null,
    hostId: null,
    fromHostId: null,
    intervalSec: 60,
    retries: 0,
    retryIntervalSec: 15,
    timeoutSec: 5,
    resendMinutes: 0,
    enabled: true,
    pushTokenHash: null,
    status: "up",
    statusSince: null,
    lastCheckAt: null,
    pauseNote: null,
    createdAt: 0,
  };
}

describe("createAlerts", () => {
  it("uses distinct dedupeKeys for separate down incidents", async () => {
    const sent: Array<{ dedupeKey?: string; category?: string }> = [];
    const alerts = createAlerts({
      notify: {
        send: vi.fn(async (payload) => {
          sent.push({
            dedupeKey: payload.dedupeKey,
            category: payload.category,
          });
        }) as never,
      } as never,
      log: { warn: vi.fn() } as never,
    });

    const row = monitorRow("api");
    await alerts.down(row, ["u1"], "Status 500", 1_000);
    await alerts.down(row, ["u1"], "Status 502", 2_000);

    expect(sent).toHaveLength(2);
    expect(sent[0]?.dedupeKey).toBe("uptime:api:down:1000");
    expect(sent[1]?.dedupeKey).toBe("uptime:api:down:2000");
    expect(sent[0]?.dedupeKey).not.toBe(sent[1]?.dedupeKey);
  });

  it("keeps the same dedupeKey for the same incident timestamp", async () => {
    const sent: string[] = [];
    const alerts = createAlerts({
      notify: {
        send: vi.fn(async (payload) => {
          if (payload.dedupeKey) sent.push(payload.dedupeKey);
        }) as never,
      } as never,
      log: { warn: vi.fn() } as never,
    });

    const row = monitorRow("api");
    await alerts.down(row, ["u1"], "Status 500", 1_000);
    await alerts.down(row, ["u1"], "Status 500", 1_000);

    expect(sent).toEqual(["uptime:api:down:1000", "uptime:api:down:1000"]);
  });
});
