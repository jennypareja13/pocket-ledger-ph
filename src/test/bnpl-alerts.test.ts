import { describe, expect, it } from "vitest";
import {
  bnplAlertDismissalKey,
  isBnplAlertDismissed,
  bnplOverspendingAlerts,
} from "@/lib/bnpl-alerts";

describe("bnplOverspendingAlerts", () => {
  it("returns no alert when there is no valid positive budget or no unpaid amount", () => {
    expect(bnplOverspendingAlerts(undefined, 8_000)).toBeNull();
    expect(bnplOverspendingAlerts(0, 8_000)).toBeNull();
    expect(bnplOverspendingAlerts(100_000, 0)).toBeNull();
  });

  it.each([
    [50_000, false, false],
    [79_990, false, false],
    [80_000, true, false],
    [99_990, true, false],
    [100_000, true, true],
    [110_000, true, true],
  ])("evaluates the exact tier boundaries for %i centavos due", (due, reaches80, reaches100) => {
    expect(bnplOverspendingAlerts(100_000, due)).toMatchObject({
      reaches80Percent: reaches80,
      reaches100Percent: reaches100,
    });
  });

  it("keeps 99.99% visibly below 100% while selecting only the 80% threshold", () => {
    expect(bnplOverspendingAlerts(100_000, 99_990)).toMatchObject({
      percent: 99.99,
      reaches80Percent: true,
      reaches100Percent: false,
    });
  });

  it("rejects invalid negative or fractional amounts", () => {
    expect(bnplOverspendingAlerts(-1, 10_000)).toBeNull();
    expect(bnplOverspendingAlerts(10_000, -1)).toBeNull();
    expect(bnplOverspendingAlerts(10_000, 1.5)).toBeNull();
  });
});

describe("bnplAlertDismissalKey", () => {
  it("preserves legacy month-wide keys and isolates each selected tier", () => {
    const legacy = bnplAlertDismissalKey("space/1", "2026-11");
    const eighty = bnplAlertDismissalKey("space/1", "2026-11", "80-percent");
    const hundred = bnplAlertDismissalKey("space/1", "2026-11", "100-percent");
    expect(legacy).toBe("pocketvault:bnpl-alert-dismissed:v1:space%2F1:2026-11");
    expect(new Set([eighty, hundred]).size).toBe(2);
    expect(bnplAlertDismissalKey("space/1", "2026-12", "80-percent")).not.toBe(eighty);
    expect(bnplAlertDismissalKey("space/2", "2026-11", "80-percent")).not.toBe(eighty);
  });

  it.each(["80-percent", "100-percent"] as const)(
    "honors a dismissal of the %s tier",
    (type) => {
      const dismissed = new Set([bnplAlertDismissalKey("space/1", "2026-11", type)]);
      expect(isBnplAlertDismissed(dismissed, "space/1", "2026-11", type)).toBe(true);
    },
  );

  it("does not carry a typed dismissal into the next month or another space", () => {
    const dismissed = new Set([
      bnplAlertDismissalKey("space/1", "2026-11", "100-percent"),
    ]);
    expect(isBnplAlertDismissed(dismissed, "space/1", "2026-12", "100-percent")).toBe(false);
    expect(isBnplAlertDismissed(dismissed, "space/2", "2026-11", "100-percent")).toBe(false);
  });

  it("honors an existing month-wide dismissal for backwards compatibility", () => {
    const dismissed = new Set([bnplAlertDismissalKey("space/1", "2026-11")]);
    expect(isBnplAlertDismissed(dismissed, "space/1", "2026-11", "80-percent")).toBe(true);
    expect(isBnplAlertDismissed(dismissed, "space/1", "2026-11", "100-percent")).toBe(true);
  });
});
