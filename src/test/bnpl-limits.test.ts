import { describe, expect, it } from "vitest";
import {
  bnplLimitInputState,
  bnplLimitProgress,
  bnplNewPlanLimitImpact,
} from "@/lib/bnpl-limits";

describe("bnplLimitProgress", () => {
  it("calculates allowance and outstanding progress using integer centavos", () => {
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

describe("bnplNewPlanLimitImpact", () => {
  it("calculates both overages for an added plan", () => {
    expect(
      bnplNewPlanLimitImpact({
        currentOutstanding: 80_000,
        newPlanTotal: 30_000,
        maxOutstanding: 100_000,
        currentMonthDue: 40_000,
        newMonthDue: 20_000,
        monthlyBudget: 50_000,
      }),
    ).toEqual({
      outstandingAfter: 110_000,
      outstandingOverBy: 10_000,
      monthlyDueAfter: 60_000,
      monthlyBudgetOverBy: 10_000,
      needsConfirmation: true,
    });
  });

  it("does not request confirmation when no configured limit is exceeded", () => {
    expect(
      bnplNewPlanLimitImpact({
        currentOutstanding: 10_000,
        newPlanTotal: 5_000,
        maxOutstanding: undefined,
        currentMonthDue: 2_000,
        newMonthDue: 1_000,
        monthlyBudget: 10_000,
      })?.needsConfirmation,
    ).toBe(false);
  });

  it("treats a configured zero limit as a real limit", () => {
    expect(
      bnplNewPlanLimitImpact({
        currentOutstanding: 0,
        newPlanTotal: 1,
        maxOutstanding: 0,
        currentMonthDue: 0,
        newMonthDue: 1,
        monthlyBudget: 0,
      }),
    ).toMatchObject({
      outstandingOverBy: 1,
      monthlyBudgetOverBy: 1,
      needsConfirmation: true,
    });
  });

  it("does not confirm for a plan due only in a later month", () => {
    expect(
      bnplNewPlanLimitImpact({
        currentOutstanding: 0,
        newPlanTotal: 10_000,
        maxOutstanding: undefined,
        currentMonthDue: 0,
        newMonthDue: 0,
        monthlyBudget: 5_000,
      })?.monthlyBudgetOverBy,
    ).toBe(0);
  });

  it("rejects fractional or negative inputs", () => {
    expect(
      bnplNewPlanLimitImpact({
        currentOutstanding: 0,
        newPlanTotal: -1,
        maxOutstanding: 100,
        currentMonthDue: 0,
        newMonthDue: 0,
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
