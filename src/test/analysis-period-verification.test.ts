import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const analysisSource = readFileSync(
  resolve(process.cwd(), "src/routes/_shell.analysis.tsx"),
  "utf8",
);

describe("Analysis period verification", () => {
  it("uses the selected period range for totals and expense shares", () => {
    expect(analysisSource).toContain("const range = periodDateRange(period, anchor)");
    expect(analysisSource).toContain(
      "periodTotalsBetween(spaceId, transactions, range.from, range.to, categories)",
    );
    expect(analysisSource).toContain("[...totals.byCategory.entries()]");
    expect(analysisSource).toContain('filter(([, c]) => c.type === "expense")');
  });

  it("uses the selected-period expense categories for the top categories panel", () => {
    expect(analysisSource).toContain('<Panel title="Top expense categories"');
    expect(analysisSource).toContain("cats.map((c, i)");
    expect(analysisSource).toContain("c.value / totals.expense");
  });

  it("keeps monthly trend bars independent of day and week filters with the explanatory note", () => {
    expect(analysisSource).toContain("periodTotals(spaceId, transactions, m, categories)");
    expect(analysisSource).toContain(
      "Bars show whole months. They don't change with the day or week filter.",
    );
  });
});
