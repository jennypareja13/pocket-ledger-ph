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
});
