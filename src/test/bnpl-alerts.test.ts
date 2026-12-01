import { describe, expect, it } from "vitest";
import {
  bnplAlertDismissalKey,
  isBnplAlertDismissed,
  bnplMonthUnpaidAmount,
  bnplOverspendingAlerts,
} from "@/lib/bnpl-alerts";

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
  it("preserves the legacy month-wide key and scopes typed keys by month and alert type", () => {
    const november = bnplAlertDismissalKey("space/1", "2026-11");
    expect(november).toBe("pocketvault:bnpl-alert-dismissed:v1:space%2F1:2026-11");
    const eighty = bnplAlertDismissalKey("space/1", "2026-11", "80-percent");
    const hundred = bnplAlertDismissalKey("space/1", "2026-11", "100-percent");
    const left = bnplAlertDismissalKey("space/1", "2026-11", "budget-left");
    expect(new Set([eighty, hundred, left]).size).toBe(3);
    expect(bnplAlertDismissalKey("space/1", "2026-12", "80-percent")).not.toBe(eighty);
    expect(bnplAlertDismissalKey("space/2", "2026-11", "80-percent")).not.toBe(eighty);
  });

  it("remembers dismissal for one alert type without dismissing the other types", () => {
    const dismissed = new Set([bnplAlertDismissalKey("space/1", "2026-11", "80-percent")]);
    expect(isBnplAlertDismissed(dismissed, "space/1", "2026-11", "80-percent")).toBe(true);
    expect(isBnplAlertDismissed(dismissed, "space/1", "2026-11", "100-percent")).toBe(false);
    expect(isBnplAlertDismissed(dismissed, "space/1", "2026-12", "80-percent")).toBe(false);
    expect(isBnplAlertDismissed(dismissed, "space/2", "2026-11", "80-percent")).toBe(false);
  });

  it("honors an existing month-wide dismissal for backwards compatibility", () => {
    const dismissed = new Set([bnplAlertDismissalKey("space/1", "2026-11")]);
    expect(isBnplAlertDismissed(dismissed, "space/1", "2026-11", "80-percent")).toBe(true);
    expect(isBnplAlertDismissed(dismissed, "space/1", "2026-11", "100-percent")).toBe(true);
  });
});

describe("bnplMonthUnpaidAmount", () => {
  it("subtracts partial payments and ignores cancelled plans", () => {
    const plans = [
      {
        data: {
          bnpl: {
            schedule: [
              { id: "part-paid", due_date: "2026-11-10", amount: 10_000 },
              { id: "unpaid", due_date: "2026-11-20", amount: 5_000 },
            ],
          },
        },
      },
      {
        data: {
          bnpl: {
            cancelled: true,
            schedule: [{ id: "cancelled", due_date: "2026-11-15", amount: 50_000 }],
          },
        },
      },
    ];
    expect(
      bnplMonthUnpaidAmount(
        plans,
        "2026-11",
        new Map([
          ["part-paid", 4_000],
          ["cancelled", 0],
        ]),
      ),
    ).toBe(11_000);
  });

  it("uses civil YYYY-MM boundaries without shifting due dates by time zone", () => {
    const plans = [
      {
        data: {
          bnpl: {
            schedule: [
              { id: "nov-end", due_date: "2026-11-30", amount: 1_000 },
              { id: "dec-start", due_date: "2026-12-01", amount: 2_000 },
            ],
          },
        },
      },
    ];
    expect(bnplMonthUnpaidAmount(plans, "2026-11", new Map())).toBe(1_000);
    expect(bnplMonthUnpaidAmount(plans, "2026-12", new Map())).toBe(2_000);
    expect(bnplMonthUnpaidAmount(plans, "2026-13", new Map())).toBe(0);
  });
});
