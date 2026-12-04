import { describe, expect, it } from "vitest";
import { matchesHelpSearch } from "@/lib/help-search";

describe("matchesHelpSearch", () => {
  it("matches every search term regardless of case", () => {
    expect(matchesHelpSearch("BNPL Budget", "BNPL (Buy now, pay later) monthly budget")).toBe(true);
    expect(matchesHelpSearch("bnpl missing", "Buy now, pay later monthly budget")).toBe(false);
  });

  it("matches terms across the whole topic description", () => {
    expect(
      matchesHelpSearch("opening balance", "Accounts, cash, opening balance and transfers"),
    ).toBe(true);
  });

  it("ignores extra whitespace and treats an empty query as a match", () => {
    expect(
      matchesHelpSearch("  account   balance ", "Account balances and movements"),
    ).toBe(true);
    expect(matchesHelpSearch("   ", "Any Help topic")).toBe(true);
  });

  it("matches accented words without requiring accents", () => {
    expect(matchesHelpSearch("cafe", "Café account")).toBe(true);
  });
});
