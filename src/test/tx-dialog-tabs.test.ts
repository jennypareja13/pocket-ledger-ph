import { describe, expect, it } from "vitest";
import { availableTxTabs, nextTxTab } from "@/components/app/TxDialog";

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

describe("nextTxTab", () => {
  const tabs = ["expense", "income", "transfer"] as const;

  it("moves forward and wraps from the last tab", () => {
    expect(nextTxTab("expense", "ArrowRight", [...tabs])).toBe("income");
    expect(nextTxTab("transfer", "ArrowRight", [...tabs])).toBe("expense");
  });

  it("moves backward and wraps from the first tab", () => {
    expect(nextTxTab("income", "ArrowLeft", [...tabs])).toBe("expense");
    expect(nextTxTab("expense", "ArrowLeft", [...tabs])).toBe("transfer");
  });

  it("supports Home and End and ignores unrelated keys", () => {
    expect(nextTxTab("income", "Home", [...tabs])).toBe("expense");
    expect(nextTxTab("income", "End", [...tabs])).toBe("transfer");
    expect(nextTxTab("income", "Enter", [...tabs])).toBeNull();
  });
});
