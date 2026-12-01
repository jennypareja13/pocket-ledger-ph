import { describe, expect, it } from "vitest";
import { bnplBudgetDraftState } from "@/lib/bnpl-budget-form";

describe("BNPL budget draft state", () => {
  it("keeps an empty draft disabled without showing an error before entry", () => {
    expect(bnplBudgetDraftState("", undefined)).toEqual({
      value: null,
      canSave: false,
      unchanged: false,
      error: null,
    });
    expect(bnplBudgetDraftState("   ", 500000).canSave).toBe(false);
  });

  it.each(["abc", "100.999", "-1"])(
    "rejects invalid typed amount %s with inline feedback",
    (input) => {
      expect(bnplBudgetDraftState(input, 500000)).toMatchObject({
        value: null,
        canSave: false,
        unchanged: false,
        error: "Enter a valid amount with up to two decimal places.",
      });
    },
  );

  it("accepts a trailing decimal point as the existing money parser does", () => {
    expect(bnplBudgetDraftState("1.", undefined)).toMatchObject({
      value: 100,
      canSave: true,
      unchanged: false,
      error: null,
    });
  });

  it("disables Save when the parsed centavo value equals the saved value", () => {
    expect(bnplBudgetDraftState("5,000.00", 500000)).toEqual({
      value: 500000,
      canSave: false,
      unchanged: true,
      error: null,
    });
  });

  it("enables Save for a valid changed value", () => {
    expect(bnplBudgetDraftState("5000.01", 500000)).toEqual({
      value: 500001,
      canSave: true,
      unchanged: false,
      error: null,
    });
  });

  it("allows a zero budget and distinguishes it from an unset budget", () => {
    expect(bnplBudgetDraftState("0", undefined)).toMatchObject({
      value: 0,
      canSave: true,
      unchanged: false,
    });
    expect(bnplBudgetDraftState("0.00", 0)).toMatchObject({
      value: 0,
      canSave: false,
      unchanged: true,
    });
  });
});
