import { describe, expect, it } from "vitest";
import { availableTxTabs } from "@/components/app/TxDialog";
import { repayableLoans } from "@/lib/selectors";
import type { Loan, Tx, TxType } from "@/lib/types";

function loan(id: string, module?: "bnpl"): Loan {
  return {
    id,
    kind: "loan",
    space_id: "space-1",
    data: {
      borrower_id: `borrower-${id}`,
      account_id: "account-1",
      principal: 20_000,
      date: "2026-11-01",
      ...(module ? { module } : {}),
    },
    deleted: false,
    created_at: "2026-11-01T00:00:00.000Z",
    updated_at: "2026-11-01T00:00:00.000Z",
    _meta: {} as Loan["_meta"],
  } as Loan;
}

function movement(id: string, loanId: string, delta: number, type: TxType): Tx {
  return {
    id,
    kind: "transaction",
    space_id: "space-1",
    data: {
      type,
      date: "2026-11-01",
      amount: Math.abs(delta),
      account_id: "account-1",
      loan_id: loanId,
      entries: [{ loan_id: loanId, delta }],
    },
    deleted: false,
    created_at: "2026-11-01T00:00:00.000Z",
    updated_at: "2026-11-01T00:00:00.000Z",
    _meta: {} as Tx["_meta"],
  } as Tx;
}

describe("available transaction tabs", () => {
  it("offers all five transaction types for a new transaction", () => {
    expect(availableTxTabs({})).toEqual([
      "expense",
      "income",
      "transfer",
      "lend",
      "loan_repayment",
    ]);
  });

  it.each(["lend", "loan_repayment"] as const)(
    "keeps a %s preset limited to its existing transaction type",
    (type) => {
      expect(availableTxTabs({ preset: { type } })).toEqual([type]);
    },
  );

  it.each(["lend", "loan_repayment"] as const)(
    "keeps an existing %s edit type locked",
    (type) => {
      expect(availableTxTabs({ edit: { data: { type } } })).toEqual([type]);
    },
  );
});

describe("repayable loan options", () => {
  const loans = [
    loan("open"),
    loan("partial"),
    loan("settled"),
    loan("overpaid"),
    loan("bnpl", "bnpl"),
  ];
  const txs = [
    movement("open-lend", "open", 2_000, "lend"),
    movement("partial-lend", "partial", 2_000, "lend"),
    movement("partial-payment", "partial", -500, "loan_repayment"),
    movement("settled-lend", "settled", 2_000, "lend"),
    movement("settled-payment", "settled", -2_000, "loan_repayment"),
    movement("overpaid-lend", "overpaid", 2_000, "lend"),
    movement("overpaid-payment", "overpaid", -2_100, "loan_repayment"),
  ];

  it("shows only ordinary loans with outstanding balances greater than zero", () => {
    expect(repayableLoans(loans, txs).map((item) => item.id)).toEqual(["open", "partial"]);
  });

  it("keeps the selected loan available when editing its repayment", () => {
    expect(repayableLoans(loans, txs, "settled").map((item) => item.id)).toEqual([
      "open",
      "partial",
      "settled",
    ]);
  });
});
