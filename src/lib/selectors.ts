import type { Account, Budget, Category, Entry, Loan, LocalRecord, Tx, Space } from "./types";

export const live = <T extends LocalRecord>(rs: T[]) => rs.filter((r) => !r.deleted);

export function excludedReportCategoryIds(categories: Category[]): Set<string> {
  return new Set(
    categories
      .filter(
        (category) => category.data.system === "borrow" || category.data.system === "borrow_repaid",
      )
      .map((category) => category.id),
  );
}

export function isReportableEntry(
  entry: Entry,
  excludedCategoryIds: ReadonlySet<string>,
): entry is Entry & { report: "income" | "expense" } {
  return !!entry.report && !(entry.category_id && excludedCategoryIds.has(entry.category_id));
}

export function accountBalance(accountId: string, txs: Tx[]): number {
  let s = 0;
  for (const t of txs)
    if (!t.deleted) for (const e of t.data.entries) if (e.account_id === accountId) s += e.delta;
  return s;
}

export function loanOutstanding(loanId: string, txs: Tx[], excludeTxId?: string): number {
  let s = 0;
  for (const t of txs)
    if (!t.deleted && t.id !== excludeTxId)
      for (const e of t.data.entries) if (e.loan_id === loanId) s += e.delta;
  return s;
}

export function loanRepaid(loanId: string, txs: Tx[]): number {
  return live(txs)
    .filter((t) => t.data.type === "loan_repayment" && t.data.loan_id === loanId)
    .reduce((a, t) => a + t.data.amount, 0);
}

export function spaceCash(spaceId: string, accounts: Account[], txs: Tx[]): number {
  return live(accounts)
    .filter((a) => a.space_id === spaceId)
    .reduce((s, a) => s + accountBalance(a.id, txs), 0);
}

export function spaceReceivable(spaceId: string, loans: Loan[], txs: Tx[]): number {
  return live(loans)
    .filter((l) => l.space_id === spaceId && !l.data.module)
    .reduce((s, l) => s + loanOutstanding(l.id, txs), 0);
}

export interface PeriodTotals {
  income: number;
  expense: number;
  net: number;
  byCategory: Map<string, { type: "income" | "expense"; total: number }>;
}

/** Income/expense for a space in a period prefix ("2026" or "2026-10"). Only `report` entries count. */
export function periodTotals(
  spaceId: string,
  txs: Tx[],
  prefix: string,
  categories: Category[] = [],
): PeriodTotals {
  const excludedCategoryIds = excludedReportCategoryIds(categories);
  const r: PeriodTotals = { income: 0, expense: 0, net: 0, byCategory: new Map() };
  for (const t of txs) {
    if (t.deleted || t.space_id !== spaceId || !t.data.date.startsWith(prefix)) continue;
    for (const e of t.data.entries) {
      if (!isReportableEntry(e, excludedCategoryIds)) continue;
      const amt = Math.abs(e.delta);
      if (e.report === "income") r.income += amt;
      else r.expense += amt;
      const k = e.category_id ?? "uncategorized";
      const cur = r.byCategory.get(k) ?? { type: e.report, total: 0 };
      cur.total += amt;
      r.byCategory.set(k, cur);
    }
  }
  r.net = r.income - r.expense;
  return r;
}

export function budgetRows(
  spaceId: string,
  month: string,
  categories: Category[],
  budgets: Budget[],
  txs: Tx[],
) {
  const totals = periodTotals(spaceId, txs, month, categories);
  return live(categories)
    .filter(
      (c) =>
        c.space_id === spaceId &&
        c.data.type === "expense" &&
        c.data.system !== "borrow" &&
        live(budgets).some(
          (b) => b.space_id === spaceId && b.data.month === month && b.data.category_id === c.id,
        ),
    )
    .map((c) => {
      const b = live(budgets).find(
        (x) => x.space_id === spaceId && x.data.category_id === c.id && x.data.month === month,
      );
      const spent = totals.byCategory.get(c.id)?.total ?? 0;
      const limit = b?.data.amount ?? 0;
      return {
        category: c,
        budget: b,
        limit,
        spent,
        remaining: limit - spent,
        pct: limit > 0 ? Math.round((spent / limit) * 100) : 0,
        over: limit > 0 && spent > limit,
      };
    });
}

/** The first-created Personal space is the protected Main Space. */
export function mainPersonalSpaceId(spaces: Space[]): string | undefined {
  return spaces
    .filter((space) => space.data.type === "personal")
    .sort(
      (a, b) =>
        a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
    )[0]?.id;
}

export function mainSpaces(spaces: Space[]) {
  return live(spaces).filter((s) => s.data.type === "personal" && !s.data.archived);
}

export function childSpaces(parentId: string, spaces: Space[]) {
  const primary = mainSpaces(spaces)[0]?.id;
  return live(spaces).filter(
    (s) =>
      !s.data.archived &&
      s.data.type === "managed" &&
      (s.data.parent_space_id === parentId || (!s.data.parent_space_id && primary === parentId)),
  );
}

/** Home shows only managed children of the selected active Main Space. */
export function homeSpaceOverview(spaceId: string, spaces: Space[]): Space[] {
  if (!mainSpaces(spaces).some((s) => s.id === spaceId)) return [];
  return childSpaces(spaceId, spaces);
}

/** Managed-space editing must not reveal other spaces. */
export function spacesPageSpaces(spaceId: string | null, spaces: Space[]): Space[] {
  const selected = spaces.find((s) => s.id === spaceId);
  return live(spaces).filter((s) => (selected?.data.type === "managed" ? s.id === spaceId : true));
}

export function ordinaryLoans(loans: Loan[]): Loan[] {
  return loans.filter((l) => !l.data.module);
}

/** Loans with a positive outstanding receivable, plus an optional selected loan for editing. */
export function repayableLoans(loans: Loan[], txs: Tx[], includeLoanId?: string): Loan[] {
  return ordinaryLoans(loans).filter(
    (loan) => loanOutstanding(loan.id, txs) > 0 || loan.id === includeLoanId,
  );
}

/** BNPL plans belong only to an active Main Space; any other selection sees none. */
export function bnplPlans(spaceId: string, spaces: Space[], loans: Loan[]): Loan[] {
  if (!mainSpaces(spaces).some((s) => s.id === spaceId)) return [];
  return live(loans).filter((l) => l.space_id === spaceId && l.data.module === "bnpl");
}

export function bnplPaidAmounts(txs: Tx[]): Map<string, number> {
  const amounts = new Map<string, number>();
  for (const t of live(txs))
    if (t.data.type === "bnpl_payment" && t.data.installment_id)
      amounts.set(t.data.installment_id, (amounts.get(t.data.installment_id) ?? 0) + t.data.amount);
  return amounts;
}

export function bnplPaidIds(txs: Tx[]): Set<string> {
  const ids = new Set<string>();
  for (const t of live(txs))
    if (t.data.type === "bnpl_payment" && t.data.installment_id) ids.add(t.data.installment_id);
  return ids;
}

/** Remaining BNPL obligation as a positive number (never -0). */
export const bnplOwed = (planId: string, txs: Tx[]) => 0 - loanOutstanding(planId, txs);

/** Module transactions are managed on their own pages, not in the generic dialog. */
export const isModuleTx = (tx: Tx) => tx.data.type.startsWith("bnpl_");
