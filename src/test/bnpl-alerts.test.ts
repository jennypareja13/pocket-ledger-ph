import { describe, expect, it } from "vitest";
import { bnplAlertDismissalKey, bnplOverspendingAlerts } from "@/lib/bnpl-alerts";

describe("bnplOverspendingAlerts", () => {
  it("returns no alert when there is no budget or the budget is zero", () => {
    expect(bnplOverspendingAlerts(undefined, 8_000)).toBeNull();
    expect(bnplOverspendingAlerts(0, 8_000)).toBeNull();
  });

  it("returns no alert when there are no unpaid obligations", () => {
    expect(bnplOverspendingAlerts(100_000, 0)).toBeNull();
  });

  it("flags the 80 percent threshold at the exact boundary", () => {
    expect(bnplOverspendingAlerts(100_000, 80_000)).toMatchObject({
      percent: 80,
      reaches80Percent: true,
      reaches100Percent: false,
      budgetLeft: 20_000,
      exceedsBudgetLeft: true,
    });
  });

  it("flags the 100 percent threshold and a negative remaining budget", () => {
    expect(bnplOverspendingAlerts(100_000, 110_000)).toMatchObject({
      percent: 110,
      reaches80Percent: true,
      reaches100Percent: true,
      budgetLeft: 0,
      exceedsBudgetLeft: true,
    });
  });

  it("uses integer centavos at just below the 80 percent threshold", () => {
    expect(bnplOverspendingAlerts(100_000, 79_999)?.reaches80Percent).toBe(false);
  });

  it("uses the unpaid remainder for partial payments supplied by the caller", () => {
    expect(bnplOverspendingAlerts(100_000, 60_000)).toMatchObject({
      percent: 60,
      reaches80Percent: false,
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
  it("scopes dismissal to one Main Space and month", () => {
    const november = bnplAlertDismissalKey("space/1", "2026-11");
    expect(november).toBe("pocketvault:bnpl-alert-dismissed:v1:space%2F1:2026-11");
    expect(bnplAlertDismissalKey("space/1", "2026-12")).not.toBe(november);
    expect(bnplAlertDismissalKey("space/2", "2026-11")).not.toBe(november);
  });
});
