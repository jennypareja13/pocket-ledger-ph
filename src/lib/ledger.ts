import type { Entry, LocalRecord, TxData } from "./types";
import { isValidDate } from "./dates";
import { MAX_CENTAVOS } from "./money";
import { bnplPaymentEntries, bnplPurchaseEntries } from "./bnpl";

type TxInput = Omit<TxData, "entries">;

export function isBorrowSystemCategory(system: string | undefined): boolean {
  return system === "borrow" || system === "borrow_repaid";
}

const LOAN_ID_TYPES = new Set<TxData["type"]>([
  "lend",
  "loan_repayment",
  "bnpl_purchase",
  "bnpl_payment",
]);

/** Return a clear validation error when a transaction type cannot carry loan_id. */
export function loanIdTypeError(tx: Pick<TxData, "type" | "loan_id">): string | null {
  return tx.loan_id !== undefined && !LOAN_ID_TYPES.has(tx.type)
    ? "Only lending, loan repayment, and BNPL transactions may reference a loan."
    : null;
}

/**
 * Build the linked balance movements for one transaction.
 * Transfer principal and loan principal never carry a `report` flag,
 * so they can never appear in income/expense totals. A transfer fee is a
 * single extra debit on the source account flagged as an expense.
 */
export function buildEntries(tx: TxInput): Entry[] {
  const loanIdError = loanIdTypeError(tx);
  if (loanIdError) throw new Error(loanIdError);
  const a = tx.amount;
  switch (tx.type) {
    case "income":
      return [
        { account_id: tx.account_id, delta: a, report: "income", category_id: tx.category_id },
      ];
    case "expense":
      return [
        { account_id: tx.account_id, delta: -a, report: "expense", category_id: tx.category_id },
      ];
    case "transfer": {
      const e: Entry[] = [
        { account_id: tx.account_id, delta: -a },
        { account_id: tx.to_account_id, delta: a },
      ];
      if (tx.fee && tx.fee > 0)
        e.push({
          account_id: tx.account_id,
          delta: -tx.fee,
          report: "expense",
          category_id: tx.fee_category_id,
        });
      return e;
    }
    case "lend":
      return [
        { account_id: tx.account_id, delta: -a },
        { loan_id: tx.loan_id, delta: a },
      ];
    case "loan_repayment":
      return [
        { account_id: tx.account_id, delta: a },
        { loan_id: tx.loan_id, delta: -a },
      ];
    case "adjustment":
      return [{ account_id: tx.account_id, delta: a }];
    case "bnpl_purchase":
      return bnplPurchaseEntries({
        loanId: tx.loan_id ?? "",
        purchase: a - (tx.fee ?? 0),
        fees: tx.fee ?? 0,
        categoryId: tx.category_id,
        feeCategoryId: tx.fee_category_id,
      });
    case "bnpl_payment":
      return bnplPaymentEntries({
        loanId: tx.loan_id ?? "",
        accountId: tx.account_id,
        scheduled: a,
        extra: tx.fee,
        feeCategoryId: tx.fee_category_id,
      });
  }
}

export interface ValidationCtx {
  spaceId: string;
  accounts: LocalRecord<{ name: string }>[];
  categories: LocalRecord<{ type: string; system?: string | undefined }>[];
  loans: LocalRecord<{ principal: number; module?: string | undefined }>[];
  /** Outstanding of the referenced loan, excluding the tx being edited. */
  loanOutstanding?: number | undefined;
}

export function validateTx(tx: TxInput, ctx: ValidationCtx): string | null {
  const loanIdError = loanIdTypeError(tx);
  if (loanIdError) return loanIdError;
  const isInt = (n: unknown) => typeof n === "number" && Number.isSafeInteger(n);
  if (!isValidDate(tx.date)) return "Choose a valid date.";
  if (!isInt(tx.amount) || Math.abs(tx.amount) > MAX_CENTAVOS) return "Enter a valid amount.";
  if (tx.type === "adjustment") {
    if (tx.amount === 0) return "Adjustment cannot be zero.";
  } else if (tx.amount <= 0) return "Amount must be greater than zero.";
  if (tx.fee !== undefined && (!isInt(tx.fee) || tx.fee < 0)) return "Fee cannot be negative.";
  const categoryFor = (id?: string) =>
    ctx.categories.find((item) => item.id === id && item.space_id === ctx.spaceId);
  const feeCategory = categoryFor(tx.fee_category_id);
  if (isBorrowSystemCategory(feeCategory?.data.system))
    return "Borrow categories can only be used for Borrow transactions, not fees.";
  const transactionCategory = categoryFor(tx.category_id);
  if (
    isBorrowSystemCategory(transactionCategory?.data.system) &&
    !(
      (transactionCategory?.data.system === "borrow" && tx.type === "expense") ||
      (transactionCategory?.data.system === "borrow_repaid" && tx.type === "income")
    )
  )
    return "Borrow categories can only be used by their matching Borrow transaction type.";

  const inSpace = (id?: string) =>
    ctx.accounts.some((x) => x.id === id && x.space_id === ctx.spaceId && !x.deleted);
  if (tx.type === "bnpl_purchase" || tx.type === "bnpl_payment") {
    const plan = ctx.loans.find(
      (x) =>
        x.id === tx.loan_id && x.space_id === ctx.spaceId && !x.deleted && x.data.module === "bnpl",
    );
    if (!plan) return "Choose a BNPL plan in this space.";
    const fee = tx.fee ?? 0;
    const cat = (id?: string) => {
      const category = categoryFor(id);
      return (
        !!category &&
        category.data.type === "expense" &&
        !isBorrowSystemCategory(category.data.system)
      );
    };
    if (tx.type === "bnpl_purchase") {
      if (fee >= tx.amount) return "Fees must be less than the total.";
      if (!cat(tx.category_id)) return "Choose an expense category.";
      if (fee > 0 && !cat(tx.fee_category_id)) return "Choose a fee expense category.";
      return null;
    }
    if (!tx.installment_id) return "Choose an installment.";
    if (fee > 0 && !cat(tx.fee_category_id)) return "Choose a fee expense category.";
  }
  if (!inSpace(tx.account_id)) return "Choose an account in this space.";
  if (tx.type === "income" || tx.type === "expense") {
    const c = categoryFor(tx.category_id);
    if (!c || c.data.type !== tx.type) return `Choose an ${tx.type} category.`;
    if (isBorrowSystemCategory(c.data.system)) {
      const validBorrowType =
        (c.data.system === "borrow" && tx.type === "expense") ||
        (c.data.system === "borrow_repaid" && tx.type === "income");
      if (!validBorrowType || typeof tx.counterparty !== "string" || !tx.counterparty.trim())
        return "Borrow categories require a matching income/expense transaction and a counterparty.";
    }
  }
  if (tx.type === "transfer") {
    if (!inSpace(tx.to_account_id)) return "Choose a destination account in this space.";
    if (tx.to_account_id === tx.account_id) return "Source and destination must differ.";
    if (tx.fee && tx.fee > 0) {
      const c = categoryFor(tx.fee_category_id);
      if (!c || c.data.type !== "expense" || isBorrowSystemCategory(c.data.system))
        return "Choose a fee expense category.";
    }
  }
  if (tx.type === "lend" || tx.type === "loan_repayment") {
    const l = ctx.loans.find((x) => x.id === tx.loan_id && x.space_id === ctx.spaceId);
    if (!l) return "Choose a loan in this space.";
    if (
      tx.type === "loan_repayment" &&
      ctx.loanOutstanding !== undefined &&
      tx.amount > ctx.loanOutstanding
    )
      return "Repayment is more than what is still owed.";
  }
  return null;
}
