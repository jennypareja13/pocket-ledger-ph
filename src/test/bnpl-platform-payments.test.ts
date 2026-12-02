import { describe, expect, it } from "vitest";
import {
  earliestUnpaidPlatformMonth,
  groupPlatformPaymentsByMonth,
  overduePlatformPaymentSummary,
  platformPaymentMonthBounds,
  shiftPlatformPaymentMonth,
} from "@/lib/bnpl-platform-payments";
import { bnplView } from "@/lib/bnpl-view";
import type { Snapshot } from "@/lib/store";
import type { Loan } from "@/lib/types";
import type { PlatformDueGroup } from "@/lib/bnpl-view";
import { bnplOverspendingAlerts } from "@/lib/bnpl-alerts";

const dueDates = [
  "2026-11-30",
  "2026-12-01",
  "2027-01-01",
  "2027-02-01",
  "2027-03-01",
  "2027-04-01",
  "2027-05-01",
  "2027-06-01",
  "2027-07-01",
  "2027-08-01",
  "2027-09-01",
  "2027-10-01",
];

function plan(
  id: string,
  provider: string,
  months: 1 | 3 | 6 | 12,
  amount: number,
  options: { cancelled?: boolean } = {},
): Loan {
  return {
    id,
    space_id: "main",
    deleted: false,
    data: {
      module: "bnpl",
      label: id,
      borrower_id: "",
      account_id: "",
      principal: amount * months,
      date: "2026-11-01",
      bnpl: {
        months,
        provider,
        cancelled: options.cancelled,
        schedule: dueDates.slice(0, months).map((due_date, index) => ({
          id: `${id}-${index + 1}`,
          due_date,
          amount,
        })),
      },
    },
  } as Loan;
}

function payment(id: string, amount: number) {
  return {
    id: `payment-${id}`,
    space_id: "main",
    deleted: false,
    data: {
      type: "bnpl_payment",
      installment_id: id,
      amount,
      entries: [],
    },
  };
}

function makeSnapshot(): Snapshot {
  return {
    spaces: [
      {
        id: "main",
        deleted: false,
        data: { name: "Main", type: "personal", modules: { bnpl: true }, bnpl_budget: 100_000 },
      },
    ],
    loans: [
      plan("one", "Shopee", 1, 1_000),
      plan("three", "Shopee", 3, 1_000),
      plan("six", "TikTok", 6, 3_000),
      plan("twelve", "SPayLater", 12, 4_000),
      plan("cancelled", "Shopee", 1, 9_000, { cancelled: true }),
    ],
    transactions: [payment("three-1", 500), payment("three-2", 1_000)],
  } as unknown as Snapshot;
}

describe("BNPL platform month grouping and overdue visibility", () => {
  it("groups remaining installments by month and keeps providers separate", () => {
    const view = bnplView(makeSnapshot(), "main", "2026-11-30");
    const grouped = groupPlatformPaymentsByMonth(view.platformGroups);
    expect([...grouped.keys()]).toEqual([
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
      "2027-03",
      "2027-04",
      "2027-05",
      "2027-06",
      "2027-07",
      "2027-08",
      "2027-09",
      "2027-10",
    ]);
    expect(grouped.get("2026-11")?.map((group) => group.provider)).toEqual([
      "Shopee",
      "SPayLater",
      "TikTok",
    ]);
  });

  it("handles 1, 3, 6 and 12-month plans, partial payments, fully paid items and cancelled plans", () => {
    const view = bnplView(makeSnapshot(), "main", "2026-11-30");
    expect(
      view.plans.map((item) => item.plan.data.bnpl?.months).sort((a, b) => (a ?? 0) - (b ?? 0)),
    ).toEqual([1, 3, 6, 12]);
    expect(view.upcoming.some((item) => item.planId === "cancelled")).toBe(false);
    expect(view.upcoming.some((item) => item.installment.id === "three-2")).toBe(false);
    expect(view.upcoming.find((item) => item.installment.id === "three-1")).toMatchObject({
      paidAmount: 500,
      installment: { amount: 500, due_date: "2026-11-30" },
    });
    const novemberShopee = view.platformGroups.find(
      (group) => group.month === "2026-11" && group.provider === "Shopee",
    );
    expect(novemberShopee?.total).toBe(1_500);
  });

  it("counts only remaining installments with due dates strictly before today", () => {
    const groups = groupPlatformPaymentsByMonth(
      bnplView(makeSnapshot(), "main", "2026-11-30").platformGroups,
    );
    const flat = [...groups.values()].flat();
    expect(overduePlatformPaymentSummary(flat, "2026-11-30")).toBeNull();
    expect(overduePlatformPaymentSummary(flat, "2026-12-01")).toEqual({
      count: 4,
      total: 8_500,
      earliestMonth: "2026-11",
    });
  });

  it("includes overdue items from earlier months and earlier days this month, but not today or future dates", () => {
    const group = {
      id: "mixed",
      provider: "Shopee",
      month: "2026-10",
      total: 10_000,
      items: [
        { installment: { id: "oct", due_date: "2026-10-31", amount: 1_000 } },
        { installment: { id: "nov-past", due_date: "2026-11-14", amount: 2_000 } },
        { installment: { id: "today", due_date: "2026-11-15", amount: 3_000 } },
        { installment: { id: "future-month", due_date: "2026-12-01", amount: 4_000 } },
      ],
    } as unknown as PlatformDueGroup;
    expect(overduePlatformPaymentSummary([group], "2026-11-15")).toEqual({
      count: 2,
      total: 3_000,
      earliestMonth: "2026-10",
    });
    expect(overduePlatformPaymentSummary([group], "2026-12-01")).toEqual({
      count: 3,
      total: 6_000,
      earliestMonth: "2026-10",
    });
  });

  it("uses v.committed as the same single source of current-month unpaid amounts for alerts", () => {
    const view = bnplView(makeSnapshot(), "main", "2026-11-30");
    expect(bnplOverspendingAlerts(100_000, view.committed)?.due).toBe(view.committed);
    expect(view.committed).toBe(8_500);
  });

  it("finds the earliest month with remaining installments and returns null when empty", () => {
    const groups = [
      ...groupPlatformPaymentsByMonth(
        bnplView(makeSnapshot(), "main", "2026-11-30").platformGroups,
      ).values(),
    ].flat();
    expect(earliestUnpaidPlatformMonth(groups)).toBe("2026-11");
    expect(earliestUnpaidPlatformMonth([])).toBeNull();
  });

  it("sets navigation bounds around payment months while retaining the current month", () => {
    const groups = [
      ...groupPlatformPaymentsByMonth(
        bnplView(makeSnapshot(), "main", "2026-11-30").platformGroups,
      ).values(),
    ].flat();
    expect(platformPaymentMonthBounds(groups, "2026-10")).toEqual({
      firstMonth: "2026-10",
      lastMonth: "2027-10",
    });
    expect(platformPaymentMonthBounds(groups, "2026-12")).toEqual({
      firstMonth: "2026-11",
      lastMonth: "2027-10",
    });
    expect(platformPaymentMonthBounds([], "2026-12")).toEqual({
      firstMonth: "2026-12",
      lastMonth: "2026-12",
    });
    expect(() => platformPaymentMonthBounds([], "2026-13")).toThrow("valid current month");
  });

  it("clamps month navigation at both ends and crosses year boundaries as civil months", () => {
    const bounds = { firstMonth: "2026-11", lastMonth: "2027-01" };
    expect(shiftPlatformPaymentMonth("2026-11", -1, bounds)).toBe("2026-11");
    expect(shiftPlatformPaymentMonth("2026-11", 1, bounds)).toBe("2026-12");
    expect(shiftPlatformPaymentMonth("2026-12", 1, bounds)).toBe("2027-01");
    expect(shiftPlatformPaymentMonth("2027-01", 1, bounds)).toBe("2027-01");
  });

  it("keeps Asia/Manila due dates on their stored calendar month at month and year edges", () => {
    const view = bnplView(makeSnapshot(), "main", "2026-11-30");
    const grouped = groupPlatformPaymentsByMonth(view.platformGroups);
    expect(
      grouped
        .get("2026-11")
        ?.every((group) => group.items.every((item) => item.installment.due_date === "2026-11-30")),
    ).toBe(true);
    expect(
      grouped
        .get("2026-12")
        ?.every((group) => group.items.every((item) => item.installment.due_date === "2026-12-01")),
    ).toBe(true);
  });
});
