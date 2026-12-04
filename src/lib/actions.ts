import { buildEntries, validateTx } from "./ledger";
import { loanOutstanding, mainPersonalSpaceId, mainSpaces } from "./selectors";
import type { Change, LedgerStore, Snapshot } from "./store";
import type {
  AccountData,
  AccountType,
  BudgetData,
  CategoryData,
  LoanData,
  SpaceData,
  SpaceType,
  TxData,
  Tx,
} from "./types";
import { todayManila } from "./dates";

const DEFAULT_CATEGORIES: Record<SpaceType, { income: string[]; expense: string[] }> = {
  personal: {
    income: ["Salary", "Business", "Gifts", "Other income"],
    expense: ["Food", "Transport", "Bills & utilities", "Shopping", "Health", "Other expenses"],
  },
  managed: {
    income: ["Contributions", "Interest", "Other income"],
    expense: ["Disbursements", "Other expenses"],
  },
};

export async function createSpace(
  store: LedgerStore,
  name: string,
  type: SpaceType,
  parentId?: string,
) {
  const id = crypto.randomUUID();
  const d = DEFAULT_CATEGORIES[type];
  const cat = (n: string, t: "income" | "expense", system?: "fee"): Change => ({
    kind: "category",
    space_id: id,
    data: { name: n, type: t, ...(system ? { system } : {}) } satisfies CategoryData,
  });
  await store.apply([
    {
      kind: "space",
      id,
      space_id: id,
      data: {
        name: name.trim(),
        type,
        ...(type === "managed"
          ? {
              parent_space_id:
                parentId ?? store.getSnapshot().spaces.find((s) => s.data.type === "personal")?.id,
            }
          : {}),
      } satisfies SpaceData,
    },
    ...d.income.map((n) => cat(n, "income")),
    ...d.expense.map((n) => cat(n, "expense")),
    cat("Bank & transfer fees", "expense", "fee"),
  ]);
  return id;
}

/**
 * Permanently remove an unused space. The first-created Personal space is
 * the Main Space and is never deletable. Other Personal spaces must be
 * archived first. Financial or user-entered records must be preserved.
 * Categories belonging only to the deleted space are removed with it.
 */
export async function deleteEmptySpace(store: LedgerStore, spaceId: string) {
  const snap = store.getSnapshot();
  const space = snap.spaces.find((item) => item.id === spaceId);
  if (!space) throw new Error("Space not found.");
  if (space.data.type === "personal" && mainPersonalSpaceId(snap.spaces) === spaceId)
    throw new Error("The Main Space cannot be deleted.");
  if (space.data.type === "personal" && !space.data.archived)
    throw new Error("Archive this Personal space before deleting it.");
  const hasRecords =
    snap.accounts.some((item) => item.space_id === spaceId) ||
    snap.transactions.some((item) => item.space_id === spaceId) ||
    snap.budgets.some((item) => item.space_id === spaceId) ||
    snap.borrowers.some((item) => item.space_id === spaceId) ||
    snap.loans.some((item) => item.space_id === spaceId);
  if (hasRecords)
    throw new Error(
      "This space contains financial records. Keep it archived to preserve its history.",
    );
  const hasChildren = snap.spaces.some(
    (item) => item.id !== spaceId && item.data.parent_space_id === spaceId,
  );
  if (hasChildren) throw new Error("Move or delete its child spaces before deleting this space.");
  const categoryIds = snap.categories
    .filter((item) => item.space_id === spaceId)
    .map((item) => item.id);
  await store.remove([spaceId, ...categoryIds]);
}

export async function createAccount(
  store: LedgerStore,
  spaceId: string,
  name: string,
  type: AccountType,
  opening: number,
) {
  const id = crypto.randomUUID();
  const changes: Change[] = [
    {
      kind: "account",
      id,
      space_id: spaceId,
      data: { name: name.trim(), type } satisfies AccountData,
    },
  ];
  if (opening !== 0) changes.push(adjustmentChange(spaceId, id, opening, "Opening balance"));
  await store.apply(changes);
  return id;
}

function adjustmentChange(
  spaceId: string,
  accountId: string,
  amount: number,
  note: string,
): Change {
  const base = {
    type: "adjustment" as const,
    date: todayManila(),
    amount,
    account_id: accountId,
    note,
  };
  return {
    kind: "transaction",
    space_id: spaceId,
    data: { ...base, entries: buildEntries(base) } satisfies TxData,
  };
}

/** Sum of all recorded opening/adjustment movements for an account. */
export function openingTotal(accountId: string, txs: Tx[]) {
  return txs
    .filter((t) => !t.deleted && t.data.type === "adjustment" && t.data.account_id === accountId)
    .reduce((s, t) => s + t.data.amount, 0);
}

/** Opening balance changes are recorded as a visible adjustment, never a silent overwrite. */
export async function correctOpening(
  store: LedgerStore,
  snap: Snapshot,
  accountId: string,
  newOpening: number,
) {
  const acc = snap.accounts.find((a) => a.id === accountId);
  if (!acc) throw new Error("Account not found");
  const diff = newOpening - openingTotal(accountId, snap.transactions);
  if (diff === 0) return;
  if (!acc.space_id) throw new Error("Account space not found");
  await store.apply([
    adjustmentChange(acc.space_id, accountId, diff, "Opening balance correction"),
  ]);
}

export type TxInput = Omit<TxData, "entries">;

export async function saveTransaction(
  store: LedgerStore,
  snap: Snapshot,
  spaceId: string,
  input: TxInput,
  id?: string,
) {
  const clean: TxInput = { ...input, note: input.note?.trim() || undefined };
  if (clean.type !== "transfer") {
    delete clean.fee;
    delete clean.fee_category_id;
    delete clean.to_account_id;
  }
  if (clean.type === "transfer" && !clean.fee) {
    delete clean.fee;
    delete clean.fee_category_id;
  }
  const err = validateTx(clean, {
    spaceId,
    accounts: snap.accounts,
    categories: snap.categories,
    loans: snap.loans,
    loanOutstanding: clean.loan_id
      ? loanOutstanding(clean.loan_id, snap.transactions, id)
      : undefined,
  });
  if (err) throw new Error(err);
  const category = snap.categories.find(
    (item) => item.id === clean.category_id && item.space_id === spaceId,
  );
  const trackedBorrow =
    category?.data.system === "borrow" || category?.data.system === "borrow_repaid";
  if (trackedBorrow) {
    if (!mainSpaces(snap.spaces).some((space) => space.id === spaceId))
      throw new Error("Borrow tracking is only available in the Main Space.");
    const space = snap.spaces.find((item) => item.id === spaceId);
    const previous = id ? snap.transactions.find((item) => item.id === id) : undefined;
    const previousCategory = previous
      ? snap.categories.find((item) => item.id === previous.data.category_id)
      : undefined;
    const editingBorrow =
      previousCategory?.data.system === "borrow" ||
      previousCategory?.data.system === "borrow_repaid";
    if (space?.data.modules?.borrow !== true && !editingBorrow)
      throw new Error("Enable Borrow tracking before recording a Borrow transaction.");
    const counterparty = clean.counterparty?.trim().replace(/\s+/g, " ");
    if (!counterparty) throw new Error("Enter the person's name.");
    if (counterparty.length > 60)
      throw new Error("The person's name must be 60 characters or fewer.");
    clean.counterparty = counterparty;
  } else {
    delete clean.counterparty;
  }
  const entries = buildEntries(clean);
  if (trackedBorrow)
    entries.forEach((entry) => {
      delete entry.report;
    });
  return store.save<TxData>("transaction", spaceId, { ...clean, entries }, id);
}

export async function createLoan(
  store: LedgerStore,
  snap: Snapshot,
  spaceId: string,
  loan: Omit<LoanData, "settled_at">,
) {
  const loanId = crypto.randomUUID();
  const tx: TxInput = {
    type: "lend",
    date: loan.date,
    amount: loan.principal,
    account_id: loan.account_id,
    loan_id: loanId,
    note: loan.note,
  };
  const err = validateTx(tx, {
    spaceId,
    accounts: snap.accounts,
    categories: snap.categories,
    loans: [{ id: loanId, space_id: spaceId, data: { principal: loan.principal } } as never],
  });
  if (err) throw new Error(err);
  if (!snap.borrowers.some((b) => b.id === loan.borrower_id)) throw new Error("Choose a person.");
  await store.apply([
    { kind: "loan", id: loanId, space_id: spaceId, data: loan },
    { kind: "transaction", space_id: spaceId, data: { ...tx, entries: buildEntries(tx) } },
  ]);
  return loanId;
}

export async function deleteLoan(store: LedgerStore, snap: Snapshot, loanId: string) {
  const ids = [
    loanId,
    ...snap.transactions.filter((t) => t.data.loan_id === loanId).map((t) => t.id),
  ];
  await store.remove(ids);
}

export async function setBudget(
  store: LedgerStore,
  snap: Snapshot,
  spaceId: string,
  categoryId: string,
  month: string,
  amount: number,
) {
  const existing = snap.budgets.find(
    (b) => b.space_id === spaceId && b.data.category_id === categoryId && b.data.month === month,
  );
  if (amount === 0 && existing) return store.remove([existing.id]);
  return store.save<BudgetData>(
    "budget",
    spaceId,
    { category_id: categoryId, month, amount },
    existing?.id,
  );
}
