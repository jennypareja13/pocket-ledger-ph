import { describe, expect, it } from "vitest";
import { availableTxTabs } from "@/components/app/TxDialog";

describe("availableTxTabs", () => {
  it("shows only Expense, Income and Transfer for a new transaction", () => {
    expect(availableTxTabs({})).toEqual(["expense", "income", "transfer"]);
  });

  it("does not expose legacy loan types through a new-transaction preset", () => {
    expect(availableTxTabs({ preset: { type: "lend" } })).toEqual([
      "expense",
      "income",
      "transfer",
    ]);
    expect(availableTxTabs({ preset: { type: "loan_repayment" } })).toEqual([
      "expense",
      "income",
      "transfer",
    ]);
  });

  it("locks edits of legacy lending and repayment transactions to their original type", () => {
    expect(availableTxTabs({ edit: { data: { type: "lend" } } })).toEqual(["lend"]);
    expect(availableTxTabs({ edit: { data: { type: "loan_repayment" } } })).toEqual([
      "loan_repayment",
    ]);
  });

  it("keeps the three ordinary tabs available when editing an ordinary transaction", () => {
    expect(availableTxTabs({ edit: { data: { type: "expense" } } })).toEqual([
      "expense",
      "income",
      "transfer",
    ]);
  });

  it("keeps the three ordinary tabs available for a transfer preset", () => {
    expect(availableTxTabs({ preset: { type: "transfer" } })).toEqual([
      "expense",
      "income",
      "transfer",
    ]);
  });
});
