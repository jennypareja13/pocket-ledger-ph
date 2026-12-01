import { describe, expect, it } from "vitest";
import { bnplBudgetSaveState } from "@/lib/bnpl-budget-state";

describe("BNPL budget save state", () => {
  it("disables saving for an empty value", () => {
    expect(bnplBudgetSaveState("", 500_000)).toMatchObject({
      amount: null,
      invalid: true,
      unchanged: false,
      canSave: false,
    });
  });

  it.each(["abc", "-1", "1.001", "100000000001"])(
    "disables saving for invalid amount %s",
    (value) => {
      expect(bnplBudgetSaveState(value, 500_000).canSave).toBe(false);
    },
  );

  it("disables saving when the parsed centavos equal the saved amount", () => {
    expect(bnplBudgetSaveState("5,000.00", 500_000)).toMatchObject({
      amount: 500_000,
      invalid: false,
      unchanged: true,
      canSave: false,
    });
  });

  it("allows a valid changed amount and zero", () => {
    expect(bnplBudgetSaveState("5,001.25", 500_000).canSave).toBe(true);
    expect(bnplBudgetSaveState("0", undefined).canSave).toBe(true);
  });

  it("disables saving while a write is in progress", () => {
    expect(bnplBudgetSaveState("6000", 500_000, true).canSave).toBe(false);
  });
});
