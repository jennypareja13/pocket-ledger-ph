import { describe, expect, it } from "vitest";
import { periodDateRange } from "@/lib/dates";
import { periodTotalsBetween } from "@/lib/period-totals";
import type { Tx } from "@/lib/types";

const at = "2026-11-12T00:00:00.000Z";

function transaction(
  id: string,
  spaceId: string,
  date: string,
  entries: Tx["data"]["entries"],
  deleted = false,
): Tx {
  return {
    id,
    kind: "transaction",
    space_id: spaceId,
    data: {
      type: "expense",
      date,
      amount: 1000,
      account_id: "account",
      entries,
    },
    deleted,
    created_at: at,
    updated_at: at,
    _meta: { sync: "pending", rev: 0, mutation_id: id },
  };
}

describe("periodTotalsBetween", () => {
  it("aggregates inclusive reportable entries for one space", () => {
    const txs = [
      transaction("income", "main", "2026-11-01", [
        { delta: 5000, report: "income", category_id: "salary" },
      ]),
      transaction("expense", "main", "2026-11-30", [
        { delta: -1200, report: "expense", category_id: "food" },
      ]),
      transaction("outside", "main", "2026-12-01", [
        { delta: -700, report: "expense", category_id: "food" },
      ]),
      transaction("foreign", "other", "2026-11-10", [
        { delta: -900, report: "expense", category_id: "food" },
      ]),
      transaction(
        "deleted",
        "main",
        "2026-11-10",
        [{ delta: -800, report: "expense", category_id: "food" }],
        true,
      ),
      transaction("transfer", "main", "2026-11-10", [{ delta: -300 }]),
      transaction("loan-principal", "main", "2026-11-11", [{ delta: -2500, loan_id: "loan" }]),
      transaction("bnpl-payment", "main", "2026-11-12", [{ delta: -4000, loan_id: "bnpl" }]),
    ];

    const totals = periodTotalsBetween("main", txs, "2026-11-01", "2026-11-30");
    expect(totals.income).toBe(5000);
    expect(totals.expense).toBe(1200);
    expect(totals.net).toBe(3800);
    expect([...totals.byCategory]).toEqual([
      ["salary", { type: "income", total: 5000 }],
      ["food", { type: "expense", total: 1200 }],
    ]);
  });

  it("uses selected day, Monday-Sunday week, month, and year boundaries", () => {
    const txs = [
      transaction("october", "main", "2026-10-31", [
        { delta: -50, report: "expense", category_id: "food" },
      ]),
      transaction("monday", "main", "2026-11-02", [
        { delta: -100, report: "expense", category_id: "food" },
      ]),
      transaction("sunday", "main", "2026-11-08", [
        { delta: -200, report: "expense", category_id: "food" },
      ]),
      transaction("next-week", "main", "2026-11-09", [
        { delta: -400, report: "expense", category_id: "food" },
      ]),
      transaction("month-end", "main", "2026-11-30", [
        { delta: -800, report: "expense", category_id: "food" },
      ]),
      transaction("december", "main", "2026-12-01", [
        { delta: -1600, report: "expense", category_id: "food" },
      ]),
      transaction("year-end", "main", "2026-12-31", [
        { delta: -3200, report: "expense", category_id: "food" },
      ]),
      transaction("next-year", "main", "2027-01-01", [
        { delta: -6400, report: "expense", category_id: "food" },
      ]),
    ];

    const selected = (period: "day" | "week" | "month" | "year", anchor: string) => {
      const range = periodDateRange(period, anchor);
      return periodTotalsBetween("main", txs, range.from, range.to).expense;
    };

    expect(selected("day", "2026-11-02")).toBe(100);
    expect(selected("week", "2026-11-08")).toBe(300);
    expect(selected("month", "2026-11-30")).toBe(1500);
    expect(selected("year", "2026-12-31")).toBe(6350);
  });

  it("returns zero totals for an empty period", () => {
    expect(periodTotalsBetween("main", [], "2026-11-01", "2026-11-30")).toEqual({
      income: 0,
      expense: 0,
      net: 0,
      byCategory: new Map(),
    });
  });

  it("rejects invalid and reversed ranges", () => {
    const txs: Tx[] = [];
    expect(() => periodTotalsBetween("main", txs, "2026-02-30", "2026-03-01")).toThrow(
      "valid date range",
    );
    expect(() => periodTotalsBetween("main", txs, "2026-03-02", "2026-03-01")).toThrow(
      "valid date range",
    );
  });
});
