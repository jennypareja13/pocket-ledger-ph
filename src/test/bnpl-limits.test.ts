import { describe, expect, it } from "vitest";
import {
  bnplBudgetAllowanceProgress,
  bnplBudgetOverBy,
  bnplLimitInputState,
  bnplLimitProgress,
  bnplNewPlanLimitImpact,
  SUGGESTED_BNPL_SHARE_OF_ALLOWANCE,
  suggestedBnplBudget,
} from "@/lib/bnpl-limits";

describe("bnplLimitProgress", () => {
  it("calculates progress using integer centavos", () => {
    expect(bnplLimitProgress(7_500, 10_000)).toEqual({
      amount: 7_500,
      limit: 10_000,
      percent: 75,
      over: false,
      remaining: 2_500,
    });
  });

  it("handles zero and exceeded limits without division by zero", () => {
    expect(bnplLimitProgress(0, 0)?.percent).toBe(0);
    expect(bnplLimitProgress(100, 0)).toMatchObject({ percent: 100, over: true, remaining: 0 });
    expect(bnplLimitProgress(12_000, 10_000)).toMatchObject({
      percent: 120,
      over: true,
      remaining: 0,
    });
  });

  it("returns no progress when a limit is not configured or values are invalid", () => {
    expect(bnplLimitProgress(100, undefined)).toBeNull();
    expect(bnplLimitProgress(-1, 100)).toBeNull();
    expect(bnplLimitProgress(1.5, 100)).toBeNull();
  });
});

describe("BNPL allowance advice", () => {
  it("uses one general guideline constant and rounds down to whole pesos", () => {
    expect(SUGGESTED_BNPL_SHARE_OF_ALLOWANCE).toBe(0.2);
    expect(suggestedBnplBudget(100_000)).toBe(20_000);
    expect(suggestedBnplBudget(123_456)).toBe(24_600);
    expect(suggestedBnplBudget(99)).toBe(0);
    expect(suggestedBnplBudget(undefined)).toBeNull();
    expect(suggestedBnplBudget(-1)).toBeNull();
  });

  it("calculates the amount over the suggestion in centavos", () => {
    expect(bnplBudgetOverBy(30_000, 20_000)).toBe(10_000);
    expect(bnplBudgetOverBy(20_000, 20_000)).toBe(0);
    expect(bnplBudgetOverBy(10_000, 20_000)).toBe(0);
    expect(bnplBudgetOverBy(undefined, 20_000)).toBeNull();
  });

  it("calculates the budget as a percentage of the allowance", () => {
    expect(bnplBudgetAllowanceProgress(20_000, 100_000)).toMatchObject({
      amount: 20_000,
      limit: 100_000,
      percent: 20,
      over: false,
      remaining: 80_000,
    });
    expect(bnplBudgetAllowanceProgress(20_000, undefined)).toBeNull();
    expect(bnplBudgetAllowanceProgress(undefined, 100_000)).toBeNull();
  });
});

describe("bnplNewPlanLimitImpact", () => {
  it("compares only the proposed month's due against the monthly BNPL budget", () => {
    expect(
      bnplNewPlanLimitImpact({
        currentMonthDue: 40_000,
        newMonthDue: 20_000,
        monthlyBudget: 50_000,
      }),
    ).toEqual({
      monthlyDueAfter: 60_000,
      monthlyBudgetOverBy: 10_000,
      needsConfirmation: true,
    });
  });

  it("does not request confirmation when no configured budget is exceeded", () => {
    expect(
      bnplNewPlanLimitImpact({
        currentMonthDue: 2_000,
        newMonthDue: 1_000,
        monthlyBudget: 10_000,
      })?.needsConfirmation,
    ).toBe(false);
    expect(
      bnplNewPlanLimitImpact({
        currentMonthDue: 0,
        newMonthDue: 100_000,
        monthlyBudget: undefined,
      })?.needsConfirmation,
    ).toBe(false);
  });

  it("treats a configured zero budget as a real limit", () => {
    expect(
      bnplNewPlanLimitImpact({
        currentMonthDue: 0,
        newMonthDue: 1,
        monthlyBudget: 0,
      }),
    ).toMatchObject({ monthlyBudgetOverBy: 1, needsConfirmation: true });
  });

  it("does not confirm for a plan due only in a later month", () => {
    expect(
      bnplNewPlanLimitImpact({
        currentMonthDue: 0,
        newMonthDue: 0,
        monthlyBudget: 5_000,
      })?.monthlyBudgetOverBy,
    ).toBe(0);
  });

  it("rejects fractional, negative, or overflowing inputs", () => {
    expect(
      bnplNewPlanLimitImpact({
        currentMonthDue: 0,
        newMonthDue: -1,
        monthlyBudget: 100,
      }),
    ).toBeNull();
    expect(
      bnplNewPlanLimitImpact({
        currentMonthDue: Number.MAX_SAFE_INTEGER,
        newMonthDue: 1,
        monthlyBudget: 100,
      }),
    ).toBeNull();
  });
});

describe("bnplLimitInputState", () => {
  it("treats empty as unset and unchanged when no saved limit exists", () => {
    expect(bnplLimitInputState("", undefined)).toMatchObject({
      amount: null,
      invalid: false,
      unchanged: true,
      canSave: false,
    });
  });

  it("allows clearing a saved limit", () => {
    expect(bnplLimitInputState("", 10_000).canSave).toBe(true);
  });

  it("disables invalid, unchanged, or busy values", () => {
    expect(bnplLimitInputState("abc", 10_000).canSave).toBe(false);
    expect(bnplLimitInputState("100.00", 10_000).canSave).toBe(false);
    expect(bnplLimitInputState("200.00", 10_000, true).canSave).toBe(false);
  });

  it("allows changed values including zero", () => {
    expect(bnplLimitInputState("150.00", 10_000).canSave).toBe(true);
    expect(bnplLimitInputState("0", undefined).canSave).toBe(true);
  });
});
