import { describe, expect, it } from "vitest";
import { evenSplit } from "@/lib/bnpl-view";
import {
  calculateBeforeBuyCost,
  calculateBnplCostImpact,
  summarizeBnplPlanCost,
} from "@/lib/bnpl-cost";

describe("calculateBeforeBuyCost", () => {
  it("keeps late fees separate from repayment totals and installments", () => {
    expect(
      calculateBeforeBuyCost({
        price: 10_000,
        installments: 3,
        feeAmount: 100,
        feeMode: "per_installment",
        lateFee: 50,
      }),
    ).toMatchObject({
      price: 10_000,
      feeTotal: 300,
      lateFee: 50,
      extraCost: 300,
      totalRepayment: 10_300,
      installments: [3_433, 3_433, 3_434],
    });
  });

  it("produces identical repayment totals with or without an estimated late fee", () => {
    const base = calculateBeforeBuyCost({
      price: 10_000,
      installments: 3,
      feeAmount: 100,
      feeMode: "per_installment",
    });
    const withLateFee = calculateBeforeBuyCost({
      price: 10_000,
      installments: 3,
      feeAmount: 100,
      feeMode: "per_installment",
      lateFee: 500,
    });
    expect(withLateFee).toMatchObject({
      lateFee: 500,
      extraCost: 300,
      totalRepayment: 10_300,
      installments: [3_433, 3_433, 3_434],
    });
    expect(withLateFee?.extraCost).toBe(base?.extraCost);
    expect(withLateFee?.totalRepayment).toBe(base?.totalRepayment);
    expect(withLateFee?.installments).toEqual(base?.installments);
  });

  it("adds a total fee and uses the existing even-split remainder rule", () => {
    const result = calculateBeforeBuyCost({
      price: 56_500,
      installments: 3,
      feeAmount: 1,
      feeMode: "total",
    });
    expect(result?.totalRepayment).toBe(56_501);
    expect(result?.installments).toEqual(evenSplit(56_501, 3));
    expect(result?.installments).toEqual([18_833, 18_834, 18_834]);
  });

  it("supports the four requested terms and rejects invalid amounts", () => {
    for (const installments of [1, 3, 6, 12] as const) {
      expect(
        calculateBeforeBuyCost({ price: 1_000, installments, feeMode: "total" }),
      ).not.toBeNull();
    }
    expect(calculateBeforeBuyCost({ price: 0, installments: 3, feeMode: "total" })).toBeNull();
    expect(
      calculateBeforeBuyCost({
        price: 1_000,
        installments: 3,
        feeAmount: 1.5,
        feeMode: "total",
      }),
    ).toBeNull();
    expect(
      calculateBeforeBuyCost({
        price: 1_000,
        installments: 3,
        lateFee: -1,
        feeMode: "total",
      }),
    ).toBeNull();
  });

  it("calculates extra cost as a percentage of the purchase price", () => {
    expect(
      calculateBeforeBuyCost({
        price: 10_000,
        installments: 1,
        feeAmount: 500,
        feeMode: "total",
      })?.extraPercentHundredths,
    ).toBe(500);
  });
});

describe("calculateBnplCostImpact", () => {
  it("adds only installments due in the current month", () => {
    expect(
      calculateBnplCostImpact({
        currentMonthDue: 2_000,
        installmentAmounts: [1_000, 1_000, 1_000],
        dueDates: ["2026-11-30", "2026-12-01", "2027-01-01"],
        currentMonth: "2026-11",
        budget: 5_000,
        allowance: 4_000,
      }),
    ).toEqual({
      newDueThisMonth: 1_000,
      dueAfter: 3_000,
      budgetPercent: 60,
      budgetOver: false,
      allowancePercent: 75,
      allowanceOver: false,
    });
  });

  it("handles missing and zero budgets or allowances without division by zero", () => {
    expect(
      calculateBnplCostImpact({
        currentMonthDue: 0,
        installmentAmounts: [100],
        dueDates: ["2026-11-01"],
        currentMonth: "2026-11",
        budget: undefined,
        allowance: 0,
      }),
    ).toMatchObject({
      budgetPercent: null,
      budgetOver: false,
      allowancePercent: 100,
      allowanceOver: true,
    });
  });
});

describe("summarizeBnplPlanCost", () => {
  it("summarizes manually entered plan amounts and the current-month impact", () => {
    expect(
      summarizeBnplPlanCost({
        purchasePrice: 10_000,
        installmentAmounts: [3_500, 3_500, 3_500],
        dueDates: ["2026-11-15", "2026-12-15", "2027-01-15"],
        currentMonthDue: 2_000,
        currentMonth: "2026-11",
        budget: 5_000,
        allowance: 6_000,
      }),
    ).toMatchObject({
      totalRepayment: 10_500,
      purchasePrice: 10_000,
      extraCost: 500,
      extraPercentHundredths: 500,
      impact: {
        newDueThisMonth: 3_500,
        dueAfter: 5_500,
        budgetPercent: 110,
        budgetOver: true,
        allowancePercent: 92,
        allowanceOver: false,
      },
    });
  });

  it("returns no cost summary when installments total less than the purchase price", () => {
    expect(
      summarizeBnplPlanCost({
        purchasePrice: 10_001,
        installmentAmounts: [5_000, 5_000],
        dueDates: ["2026-11-01", "2026-12-01"],
        currentMonthDue: 0,
        currentMonth: "2026-11",
        budget: undefined,
        allowance: undefined,
      }),
    ).toBeNull();
  });

  it("uses total repayment as the price when no purchase price is entered", () => {
    expect(
      summarizeBnplPlanCost({
        purchasePrice: undefined,
        installmentAmounts: [500, 500],
        dueDates: ["2026-11-01", "2026-12-01"],
        currentMonthDue: 0,
        currentMonth: "2026-11",
        budget: undefined,
        allowance: undefined,
      }),
    ).toMatchObject({
      totalRepayment: 1_000,
      purchasePrice: 1_000,
      extraCost: 0,
      extraPercentHundredths: 0,
    });
  });
});
