import type { Category, Tx } from "./types";

export interface BorrowBalance {
  key: string;
  name: string;
  outstanding: number;
}

/** Normalize a typed counterparty consistently without changing the display spelling. */
export function normalizeCounterparty(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}

/** Outstanding category-based borrow balances; legacy loan records are intentionally ignored. */
export function borrowOutstandingByPerson(
  txs: Tx[],
  categories: Category[],
  excludeTransactionId?: string,
): BorrowBalance[] {
  const borrowIds = new Set(categories.filter((c) => c.data.system === "borrow").map((c) => c.id));
  const repaidIds = new Set(
    categories.filter((c) => c.data.system === "borrow_repaid").map((c) => c.id),
  );
  const totals = new Map<string, BorrowBalance>();
  const ordered = [...txs]
    .filter((tx) => !tx.deleted && tx.id !== excludeTransactionId)
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));

  for (const tx of ordered) {
    const categoryId = tx.data.category_id;
    if (!categoryId || !tx.data.counterparty) continue;
    const key = normalizeCounterparty(tx.data.counterparty);
    if (!key) continue;
    const delta =
      borrowIds.has(categoryId) && tx.data.type === "expense"
        ? tx.data.amount
        : repaidIds.has(categoryId) && tx.data.type === "income"
          ? -tx.data.amount
          : 0;
    if (!delta) continue;
    const current = totals.get(key);
    totals.set(key, {
      key,
      name: current?.name ?? tx.data.counterparty.trim().replace(/\s+/g, " "),
      outstanding: (current?.outstanding ?? 0) + delta,
    });
  }

  return [...totals.values()]
    .filter((item) => item.outstanding > 0)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Sum the visible positive per-person balances for the Home summary. */
export function borrowTotalOutstanding(balances: BorrowBalance[]): number {
  return balances.reduce((total, person) => total + person.outstanding, 0);
}

/** Generate the editable note default for a tracked Borrow transaction. */
export function borrowAutoNote(system: string | undefined, name: string): string {
  const person = name.trim().replace(/\s+/g, " ");
  if (!person) return "";
  if (system === "borrow") return `Borrowed by ${person}`;
  if (system === "borrow_repaid") return `Repaid by ${person}`;
  return "";
}

/** Replace only an empty or still-auto-generated note when the selected person changes. */
export function nextBorrowPersonNote(
  currentNote: string,
  previousAutoNote: string | null,
  nextAutoNote: string,
): string {
  return !currentNote.trim() || (previousAutoNote !== null && currentNote === previousAutoNote)
    ? nextAutoNote
    : currentNote;
}

/** Clear an auto note on category/tab change without touching user-edited text. */
export function clearBorrowAutoNote(currentNote: string, autoNote: string | null): string {
  return autoNote !== null && currentNote === autoNote ? "" : currentNote;
}
