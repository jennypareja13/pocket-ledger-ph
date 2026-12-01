import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const homeSource = readFileSync(resolve(process.cwd(), "src/routes/_shell.index.tsx"), "utf8");

describe("Home legacy Owed to Me UI removal", () => {
  it("does not import or calculate legacy receivables", () => {
    expect(homeSource).not.toMatch(/\b(spaceReceivable|loanOutstanding|ordinaryLoans)\b/);
  });

  it("does not render the old receivable panels or compact BNPL reminder", () => {
    expect(homeSource).not.toContain("Owed to this space");
    expect(homeSource).not.toContain("Money owed to me");
    expect(homeSource).not.toContain("BnplReminderPanel");
  });

  it("does not mention loans or the removed budget/receivable summary in Home copy", () => {
    expect(homeSource).not.toContain("transfers or loans");
    expect(homeSource).not.toContain("budgets and money owed to you");
  });

  it("previews up to four active account balances inside the available balance card", () => {
    expect(homeSource).toContain("const activeAccounts = accounts.filter((a) => !a.data.archived)");
    expect(homeSource).toContain("activeAccounts.slice(0, 4)");
    expect(homeSource).toContain("accountBalance(account.id, snap.transactions)");
    expect(homeSource).toContain("+{activeAccounts.length - 4} more");
  });

  it("keeps account management available in personal and managed spaces", () => {
    expect(homeSource).toContain('to="/accounts"');
    expect(homeSource).toContain("Manage accounts");
    expect(homeSource).toContain("Add an account");
    expect(homeSource).not.toContain("!isManaged &&");
  });

  it("keeps managed funds separate and makes net cash flow span the mobile row", () => {
    expect(homeSource).toContain('title="Managed funds - held for others"');
    expect(homeSource).toContain("col-span-2 lg:col-span-1");
    expect(homeSource).toContain('title="Recent transactions"');
  });
});
