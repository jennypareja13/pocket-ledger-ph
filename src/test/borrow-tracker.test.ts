import { describe, expect, it } from "vitest";
import {
  borrowAutoNote,
  borrowOutstandingByPerson,
  borrowTotalOutstanding,
  clearBorrowAutoNote,
  nextBorrowPersonNote,
  normalizeCounterparty,
} from "@/lib/borrow";
import { borrowTrackingEnabled, toggleBorrowTracking } from "@/lib/borrow-actions";
import { createAccount, createSpace, saveTransaction } from "@/lib/actions";
import {
  createPlan,
  markInstallmentPaid,
  recordPlatformPayment,
  updatePlanDetails,
} from "@/lib/bnpl-actions";
import { saveCustomBudget } from "@/lib/module-actions";
import { accountBalance, budgetRows, periodTotals } from "@/lib/selectors";
import { periodTotalsBetween } from "@/lib/period-totals";
import { transactionsCsv } from "@/lib/csv";
import { LedgerStore, memoryPersistence } from "@/lib/store";
import { restoreBackup } from "@/lib/restore";
import type { Category, Tx } from "@/lib/types";

const P = (pesos: number) => pesos * 100;
const DATE = "2026-12-02";

function category(id: string, system: "borrow" | "borrow_repaid", type: "income" | "expense") {
  return {
    id,
    kind: "category",
    space_id: "main",
    data: { name: system, type, system },
    deleted: false,
  } as Category;
}

function tx(
  id: string,
  type: "income" | "expense",
  categoryId: string,
  counterparty: string,
  amount: number,
  createdAt: string,
): Tx {
  return {
    id,
    kind: "transaction",
    space_id: "main",
    deleted: false,
    created_at: createdAt,
    updated_at: createdAt,
    data: {
      type,
      date: DATE,
      amount,
      account_id: "cash",
      category_id: categoryId,
      counterparty,
      entries: [],
    },
  } as unknown as Tx;
}

async function setup() {
  const store = new LedgerStore(memoryPersistence());
  await store.load();
  const spaceId = await createSpace(store, "Personal", "personal");
  const accountId = await createAccount(store, spaceId, "Cash", "cash", P(5_000));
  await toggleBorrowTracking(store, spaceId, true);
  const snap = store.getSnapshot();
  const borrow = snap.categories.find(
    (item) => item.space_id === spaceId && item.data.system === "borrow",
  );
  const repaid = snap.categories.find(
    (item) => item.space_id === spaceId && item.data.system === "borrow_repaid",
  );
  if (!borrow || !repaid) throw new Error("Borrow categories were not created");
  return { store, spaceId, accountId, borrow, repaid, snap: () => store.getSnapshot() };
}

describe("category-based Borrow balances", () => {
  it("normalizes names case-insensitively and collapses whitespace", () => {
    expect(normalizeCounterparty("  Jane   DOE  ")).toBe("jane doe");
  });

  it("adds partial borrow and repayment amounts and preserves first-entered capitalization", () => {
    const categories = [
      category("borrow", "borrow", "expense"),
      category("repaid", "borrow_repaid", "income"),
    ];
    const rows = [
      tx("1", "expense", "borrow", "Jane Doe", P(100), "2026-12-01T01:00:00.000Z"),
      tx("2", "expense", "borrow", "  jane   DOE ", P(50), "2026-12-01T02:00:00.000Z"),
      tx("3", "income", "repaid", "JANE DOE", P(40), "2026-12-01T03:00:00.000Z"),
    ];
    expect(borrowOutstandingByPerson(rows, categories)).toEqual([
      { key: "jane doe", name: "Jane Doe", outstanding: P(110) },
    ]);
  });

  it("hides zero and over-repaid balances while keeping other people's outstanding amounts", () => {
    const categories = [
      category("borrow", "borrow", "expense"),
      category("repaid", "borrow_repaid", "income"),
    ];
    const rows = [
      tx("1", "expense", "borrow", "Ana", P(100), "2026-12-01T01:00:00.000Z"),
      tx("2", "income", "repaid", " ana ", P(100), "2026-12-01T02:00:00.000Z"),
      tx("3", "expense", "borrow", "Ben", P(100), "2026-12-01T03:00:00.000Z"),
      tx("4", "income", "repaid", "BEN", P(120), "2026-12-01T04:00:00.000Z"),
      tx("5", "expense", "borrow", "Cara", P(200), "2026-12-01T05:00:00.000Z"),
      tx("6", "income", "repaid", "cara", P(50), "2026-12-01T06:00:00.000Z"),
    ];
    expect(borrowOutstandingByPerson(rows, categories)).toEqual([
      { key: "cara", name: "Cara", outstanding: P(150) },
    ]);
  });

  it("ignores deleted records and transactions in ordinary categories", () => {
    const categories = [
      category("borrow", "borrow", "expense"),
      category("repaid", "borrow_repaid", "income"),
    ];
    const ordinary = tx("normal", "expense", "food", "Dee", P(100), "2026-12-01T01:00:00.000Z");
    const deleted = {
      ...tx("deleted", "expense", "borrow", "Eve", P(100), "2026-12-01T02:00:00.000Z"),
      deleted: true,
    };
    expect(borrowOutstandingByPerson([ordinary, deleted], categories)).toEqual([]);
  });
});

describe("Borrow tracking toggle and category creation", () => {
  it("defaults off, creates both system categories on enable, and preserves them on disable", async () => {
    const store = new LedgerStore(memoryPersistence());
    await store.load();
    const mainId = await createSpace(store, "Personal", "personal");
    expect(borrowTrackingEnabled(store.getSnapshot(), mainId)).toBe(false);

    await toggleBorrowTracking(store, mainId, true);
    let snap = store.getSnapshot();
    expect(borrowTrackingEnabled(snap, mainId)).toBe(true);
    expect(
      snap.categories.filter(
        (item) => item.space_id === mainId && item.data.system?.startsWith("borrow"),
      ),
    ).toHaveLength(2);
    const ids = snap.categories
      .filter((item) => item.space_id === mainId && item.data.system?.startsWith("borrow"))
      .map((item) => item.id);

    await toggleBorrowTracking(store, mainId, false);
    snap = store.getSnapshot();
    expect(borrowTrackingEnabled(snap, mainId)).toBe(false);
    expect(snap.categories.filter((item) => ids.includes(item.id))).toHaveLength(2);
  });

  it("uses tracked suffixes on name collisions and avoids duplicate suffixes", async () => {
    const store = new LedgerStore(memoryPersistence());
    await store.load();
    const mainId = await createSpace(store, "Personal", "personal");
    await store.save("category", mainId, { name: "Borrow", type: "expense" });
    await store.save("category", mainId, { name: "Borrow (tracked)", type: "expense" });
    await toggleBorrowTracking(store, mainId, true);
    const tracked = store.getSnapshot().categories.find((item) => item.data.system === "borrow");
    expect(tracked?.data.name).toBe("Borrow (tracked 2)");
  });

  it("refuses Borrow transactions in managed spaces even if imported flags are present", async () => {
    const store = new LedgerStore(memoryPersistence());
    await store.load();
    const mainId = await createSpace(store, "Personal", "personal");
    const managedId = await createSpace(store, "Managed", "managed", mainId);
    const accountId = await createAccount(store, managedId, "Cash", "cash", 0);
    const managed = store.getSnapshot().spaces.find((item) => item.id === managedId);
    if (!managed) throw new Error("Managed space was not created.");
    await store.save("space", managedId, { ...managed.data, modules: { borrow: true } }, managedId);
    const borrowCategory = await store.save("category", managedId, {
      name: "Borrow",
      type: "expense",
      system: "borrow",
    });
    await expect(
      saveTransaction(store, store.getSnapshot(), managedId, {
        type: "expense",
        date: DATE,
        amount: P(10),
        account_id: accountId,
        category_id: borrowCategory.id,
        counterparty: "Jane",
      }),
    ).rejects.toThrow("Main Space");
  });

  it("refuses to enable Borrow tracking in a managed space", async () => {
    const store = new LedgerStore(memoryPersistence());
    await store.load();
    const managedId = await createSpace(store, "Managed", "managed");
    await expect(toggleBorrowTracking(store, managedId, true)).rejects.toThrow("Main Space");
  });
});

describe("Borrow accounting, reports and exports", () => {
  it("changes account balances but excludes Borrow and Borrow repaid from report totals and budgets", async () => {
    const { store, spaceId, accountId, borrow, repaid, snap } = await setup();
    await saveTransaction(store, snap(), spaceId, {
      type: "expense",
      date: DATE,
      amount: P(200),
      account_id: accountId,
      category_id: borrow.id,
      counterparty: "  Jane   Doe ",
    });
    await saveTransaction(store, snap(), spaceId, {
      type: "income",
      date: DATE,
      amount: P(50),
      account_id: accountId,
      category_id: repaid.id,
      counterparty: "jane doe",
    });

    const current = snap();
    expect(current.transactions.map((item) => item.data.counterparty)).toEqual(
      expect.arrayContaining(["jane doe", "Jane Doe"]),
    );
    expect(accountBalance(accountId, current.transactions)).toBe(P(4_850));
    expect(
      current.transactions.every((item) =>
        item.data.entries.every((entry) => entry.report === undefined),
      ),
    ).toBe(true);
    expect(
      periodTotals(spaceId, current.transactions, "2026-12", current.categories),
    ).toMatchObject({
      income: 0,
      expense: 0,
      net: 0,
    });
    const reportTagged = current.transactions.map((item) => ({
      ...item,
      data: {
        ...item.data,
        entries: item.data.entries.map((entry) => ({
          ...entry,
          report:
            entry.category_id === borrow.id
              ? ("expense" as const)
              : entry.category_id === repaid.id
                ? ("income" as const)
                : entry.report,
        })),
      },
    }));
    expect(periodTotals(spaceId, reportTagged, "2026-12", current.categories)).toMatchObject({
      income: 0,
      expense: 0,
      net: 0,
    });
    expect(
      periodTotalsBetween(spaceId, reportTagged, "2026-12-01", "2026-12-31", current.categories),
    ).toMatchObject({
      income: 0,
      expense: 0,
      net: 0,
    });

    await store.save("budget", spaceId, {
      category_id: borrow.id,
      month: "2026-12",
      amount: P(500),
    });
    expect(
      budgetRows(spaceId, "2026-12", current.categories, snap().budgets, current.transactions).some(
        (row) => row.category.id === borrow.id,
      ),
    ).toBe(false);
  });

  it("appends a formula-protected counterparty column to CSV", async () => {
    const { store, spaceId, accountId, borrow, snap } = await setup();
    await saveTransaction(store, snap(), spaceId, {
      type: "expense",
      date: DATE,
      amount: P(1),
      account_id: accountId,
      category_id: borrow.id,
      counterparty: '=HYPERLINK("https://bad.example")',
    });
    const lines = transactionsCsv(snap(), spaceId, DATE, DATE).split("\r\n");
    expect(lines[0]?.endsWith('"counterparty"')).toBe(true);
    expect(lines[1]?.endsWith('"\'=HYPERLINK(""https://bad.example"")"')).toBe(true);
  });

  it("restores new counterparty fields and remains compatible with older transactions without them", async () => {
    const { store, spaceId, accountId, borrow, snap } = await setup();
    await saveTransaction(store, snap(), spaceId, {
      type: "expense",
      date: DATE,
      amount: P(1),
      account_id: accountId,
      category_id: borrow.id,
      counterparty: "Old format",
    });
    const oldTransaction = await store.save("transaction", spaceId, {
      type: "expense",
      date: DATE,
      amount: P(2),
      account_id: accountId,
      category_id: store.getSnapshot().categories.find((item) => item.data.name === "Food")!.id,
      entries: [{ account_id: accountId, delta: -P(2), report: "expense" }],
    });
    const csvLines = transactionsCsv(snap(), spaceId, DATE, DATE).split("\r\n");
    expect(csvLines.some((line) => line.endsWith(',""'))).toBe(true);
    const records = snap().all.map(({ _meta, ...record }) => record);
    const restored = new LedgerStore(memoryPersistence());
    await restored.load();
    const count = await restoreBackup(restored, { version: 1, records }, "uuid", () => true);

    expect(count).toBe(records.length);
    expect(restored.get(oldTransaction.id)?.data).not.toHaveProperty("counterparty");
    expect(
      restored.getSnapshot().transactions.find((item) => item.data.counterparty)?.data.counterparty,
    ).toBe("Old format");
  });

  it("rejects a counterparty when a backup category ID collides with an existing ordinary category", async () => {
    const { store, spaceId, accountId, snap } = await setup();
    const before = structuredClone(store.all());
    const food = snap().categories.find((item) => item.data.name === "Food");
    if (!food) throw new Error("Food category was not created.");
    const at = new Date().toISOString();
    const records = [
      {
        id: food.id,
        kind: "category",
        space_id: spaceId,
        data: { name: "Borrow", type: "expense", system: "borrow" },
        deleted: false,
        created_at: food.created_at,
        updated_at: food.updated_at,
      },
      {
        id: crypto.randomUUID(),
        kind: "transaction",
        space_id: spaceId,
        data: {
          type: "expense",
          date: DATE,
          amount: P(1),
          account_id: accountId,
          category_id: food.id,
          counterparty: "Jane",
          entries: [
            { account_id: accountId, delta: -P(1), report: "expense", category_id: food.id },
          ],
        },
        deleted: false,
        created_at: at,
        updated_at: at,
      },
    ];
    await expect(restoreBackup(store, { version: 1, records }, "uuid", () => true)).rejects.toThrow(
      "Counterparty is only valid",
    );
    expect(store.all()).toEqual(before);
  });

  it("does not store counterparty on any other category", async () => {
    const { store, spaceId, accountId, snap } = await setup();
    const food = snap().categories.find((item) => item.data.name === "Food")!;
    const saved = await saveTransaction(store, snap(), spaceId, {
      type: "expense",
      date: DATE,
      amount: P(10),
      account_id: accountId,
      category_id: food.id,
      counterparty: "Should not persist",
    });
    expect(saved.data).not.toHaveProperty("counterparty");
  });

  it("blocks new Borrow records when tracking is disabled but preserves existing records and balances", async () => {
    const { store, spaceId, accountId, borrow, snap } = await setup();
    const existing = await saveTransaction(store, snap(), spaceId, {
      type: "expense",
      date: DATE,
      amount: P(25),
      account_id: accountId,
      category_id: borrow.id,
      counterparty: "Existing person",
    });
    const balanceBeforeDisable = accountBalance(accountId, snap().transactions);
    await toggleBorrowTracking(store, spaceId, false);
    expect(snap().transactions.some((item) => item.id === existing.id)).toBe(true);
    expect(accountBalance(accountId, snap().transactions)).toBe(balanceBeforeDisable);
    await expect(
      saveTransaction(store, snap(), spaceId, {
        type: "expense",
        date: DATE,
        amount: P(10),
        account_id: accountId,
        category_id: borrow.id,
        counterparty: "Jane",
      }),
    ).rejects.toThrow("Enable Borrow tracking");
  });
});

describe("Borrow category boundaries", () => {
  it("rejects Borrow categories for transfer fees and custom budgets", async () => {
    const { store, spaceId, accountId, borrow, snap } = await setup();
    const destination = await createAccount(store, spaceId, "Other cash", "cash", 0);
    await expect(
      saveTransaction(store, snap(), spaceId, {
        type: "transfer",
        date: DATE,
        amount: P(10),
        fee: P(1),
        account_id: accountId,
        to_account_id: destination,
        fee_category_id: borrow.id,
      }),
    ).rejects.toThrow("Borrow categories");
    await expect(
      saveCustomBudget(store, spaceId, borrow.id, "", "2026-12", P(100)),
    ).rejects.toThrow("Borrow categories");
  });

  it("rejects a Borrow category as a BNPL purchase category", async () => {
    const { store, spaceId, borrow } = await setup();
    await expect(
      createPlan(store, spaceId, {
        description: "Test purchase",
        provider: "Provider",
        purchaseDate: DATE,
        categoryId: borrow.id,
        schedule: [{ id: "installment-1", due_date: "2027-01-02", amount: P(100) }],
      }),
    ).rejects.toThrow("Choose an expense category");
  });

  it("rejects changing a BNPL plan to a Borrow purchase category", async () => {
    const { store, spaceId, borrow, snap } = await setup();
    const food = snap().categories.find((item) => item.data.name === "Food");
    if (!food) throw new Error("Food category was not created.");
    const planId = await createPlan(store, spaceId, {
      description: "Editable purchase",
      provider: "Provider",
      purchaseDate: DATE,
      categoryId: food.id,
      schedule: [{ id: "edit-installment", due_date: "2027-01-02", amount: P(100) }],
    });
    await expect(
      updatePlanDetails(store, planId, {
        description: "Edited purchase",
        provider: "Provider",
        purchaseDate: DATE,
        categoryId: borrow.id,
      }),
    ).rejects.toThrow("Choose an active expense category");
  });

  it("does not reuse a Borrow category named as the BNPL fee category", async () => {
    const { store, spaceId, accountId, snap } = await setup();
    const food = snap().categories.find((item) => item.data.name === "Food");
    if (!food) throw new Error("Food category was not created.");
    const planId = await createPlan(store, spaceId, {
      description: "Fee test",
      provider: "Provider",
      purchaseDate: DATE,
      categoryId: food.id,
      schedule: [{ id: "fee-installment", due_date: "2027-01-02", amount: P(100) }],
    });
    const borrowFeeCategory = await store.save("category", spaceId, {
      name: "BNPL fees & interest",
      type: "expense",
      system: "borrow",
    });
    const paymentId = await markInstallmentPaid(store, spaceId, planId, "fee-installment", {
      accountId,
      date: DATE,
      actualPaid: P(120),
    });
    const payment = store.getSnapshot().transactions.find((item) => item.id === paymentId);
    expect(payment?.data.fee_category_id).not.toBe(borrowFeeCategory.id);

    const plan2 = await createPlan(store, spaceId, {
      description: "Platform fee test",
      provider: "Provider",
      purchaseDate: DATE,
      categoryId: food.id,
      schedule: [{ id: "platform-installment", due_date: "2027-01-02", amount: P(100) }],
    });
    const groupId = await recordPlatformPayment(store, spaceId, {
      accountId,
      date: DATE,
      allocations: [
        { planId: plan2, installmentId: "platform-installment", principal: P(100), fee: P(20) },
      ],
      actualTotal: P(120),
    });
    const platformPayment = store
      .getSnapshot()
      .transactions.find((item) => item.data.payment_group_id === groupId);
    expect(platformPayment?.data.fee_category_id).not.toBe(borrowFeeCategory.id);
  });
});

describe("Borrow edit calculations and Home total", () => {
  it("recalculates a Borrow expense edit without counting the old amount", () => {
    const categories = [
      category("borrow", "borrow", "expense"),
      category("repaid", "borrow_repaid", "income"),
    ];
    const original = tx(
      "old-expense",
      "expense",
      "borrow",
      "Ana",
      P(100),
      "2026-12-01T01:00:00.000Z",
    );
    const repayment = tx("repayment", "income", "repaid", "Ana", P(30), "2026-12-01T02:00:00.000Z");
    const editedExpense = tx(
      "edited-expense",
      "expense",
      "borrow",
      "Ana",
      P(150),
      "2026-12-01T01:00:00.000Z",
    );
    const withoutOriginal = borrowOutstandingByPerson(
      [original, repayment],
      categories,
      original.id,
    );
    expect(withoutOriginal).toEqual([]);
    expect(borrowOutstandingByPerson([editedExpense, repayment], categories)).toMatchObject([
      { key: "ana", outstanding: P(120) },
    ]);
  });

  it("Home total equals the sum of the visible positive balances for each person", () => {
    const categories = [
      category("borrow", "borrow", "expense"),
      category("repaid", "borrow_repaid", "income"),
    ];
    const balances = borrowOutstandingByPerson(
      [
        tx("1", "expense", "borrow", "Ana", P(100), "2026-12-01T01:00:00.000Z"),
        tx("2", "income", "repaid", "Ana", P(25), "2026-12-01T02:00:00.000Z"),
        tx("3", "expense", "borrow", "Ben", P(200), "2026-12-01T03:00:00.000Z"),
        tx("4", "income", "repaid", "Ben", P(50), "2026-12-01T04:00:00.000Z"),
      ],
      categories,
    );
    expect(borrowTotalOutstanding(balances)).toBe(
      balances.reduce((sum, person) => sum + person.outstanding, 0),
    );
    expect(borrowTotalOutstanding(balances)).toBe(P(225));
  });
});

describe("Borrow note defaults", () => {
  it("prefills Borrow and repayment notes and never leaves an empty-name prefix", () => {
    expect(borrowAutoNote("borrow", "Ana")).toBe("Borrowed by Ana");
    expect(borrowAutoNote("borrow_repaid", "Ana")).toBe("Repaid by Ana");
    expect(borrowAutoNote("borrow", "   ")).toBe("");
    expect(borrowAutoNote("borrow_repaid", "")).toBe("");
  });

  it("replaces only an empty or previous auto note when the person changes", () => {
    expect(nextBorrowPersonNote("", null, "Repaid by Ana")).toBe("Repaid by Ana");
    expect(nextBorrowPersonNote("Borrowed by Ana", "Borrowed by Ana", "Borrowed by Anabel")).toBe(
      "Borrowed by Anabel",
    );
    expect(nextBorrowPersonNote("Lunch repayment", "Repaid by Ana", "Repaid by Ben")).toBe(
      "Lunch repayment",
    );
  });

  it("clears only an unchanged auto note on category or tab change", () => {
    expect(clearBorrowAutoNote("Repaid by Ana", "Repaid by Ana")).toBe("");
    expect(clearBorrowAutoNote("Manual note", "Repaid by Ana")).toBe("Manual note");
    expect(clearBorrowAutoNote("Manual note", null)).toBe("Manual note");
  });
});
