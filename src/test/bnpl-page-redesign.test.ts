import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
const page = read("src/components/app/BnplPage.tsx");
const planDialog = read("src/components/app/bnpl-plan-dialog.tsx");
const limits = read("src/lib/bnpl-limits.ts");
const alerts = read("src/lib/bnpl-alerts.ts");
const calculator = read("src/components/app/bnpl-cost-calculator.tsx");
const reminder = read("src/components/app/BnplReminderPanel.tsx");
const alertToasts = read("src/components/app/BnplAlertToasts.tsx");

function collectTsxFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return collectTsxFiles(path);
    return entry.isFile() && entry.name.endsWith(".tsx") ? [path] : [];
  });
}

describe("BNPL page redesign boundaries", () => {
  it("shows reminders above page actions and keeps Active plans before Platform payments", () => {
    const headingIndex = page.indexOf('title="Buy now, pay later"');
    const reminderIndex = page.indexOf("<BnplReminderPanel spaceId=");
    const calculatorIndex = page.indexOf("<BnplCostCalculator");
    const newPlanIndex = page.indexOf(">New plan</span>");
    const payIndex = page.indexOf("onClick={scrollToPlatformPayments}");
    const limitsIndex = page.indexOf('<Panel title="My limits"');
    const unpaidIndex = page.indexOf('label="Unpaid this month"');
    const plansIndex = page.indexOf('<Panel title="Active plans"');
    const paymentsIndex = page.indexOf('id="platform-payments"');
    expect(headingIndex).toBeGreaterThan(-1);
    expect(headingIndex).toBeLessThan(reminderIndex);
    expect(reminderIndex).toBeLessThan(calculatorIndex);
    expect(calculatorIndex).toBeLessThan(newPlanIndex);
    expect(newPlanIndex).toBeLessThan(payIndex);
    expect(payIndex).toBeLessThan(limitsIndex);
    expect(limitsIndex).toBeLessThan(unpaidIndex);
    expect(unpaidIndex).toBeLessThan(plansIndex);
    expect(plansIndex).toBeLessThan(paymentsIndex);
  });

  it("keeps the monthly budget inside My limits and removes the separate budget card and old inline alert", () => {
    expect(page).not.toContain('title="BNPL monthly budget"');
    expect(page).not.toContain("Save BNPL budget");
    expect(page).not.toContain("Remove budget");
    expect(page).not.toContain('<Panel className="mb-4 border-warning/40 bg-warning/10">');
    expect(page).toContain('label="BNPL monthly budget (₱)"');
  });

  it("does not read or show the legacy maximum outstanding value", () => {
    expect(page).not.toContain("bnpl_max_outstanding");
    expect(page).not.toContain("maxOutstanding");
    expect(planDialog).not.toContain("bnpl_max_outstanding");
    expect(planDialog).not.toContain("maximum outstanding BNPL balance");
    expect(limits).not.toContain("maxOutstanding");
    expect(alerts).not.toContain("maxOutstanding");
  });

  it("provides the calculator action, New plan, and Pay scroll action", () => {
    expect(calculator).toContain('import { Calculator } from "lucide-react"');
    expect(calculator).toContain("Before you buy");
    expect(page).toContain("<BnplCostCalculator");
    expect(page).toContain(">New plan</span>");
    expect(page).toContain("Pay");
    expect(page).toContain("scrollToPlatformPayments");
    expect(page).toContain('window.matchMedia("(prefers-reduced-motion: reduce)")');
    expect(page).toContain("heading?.focus({ preventScroll: true })");
  });

  it("uses a BNPL-only top-center Sonner toaster with explicit horizontal swipes and a close button", () => {
    expect(page).toContain('id="bnpl-alerts"');
    expect(page).toContain('position="top-center"');
    expect(page).toContain('swipeDirections={["left", "right"]}');
    expect(page).toContain("closeButton");
    expect(alertToasts).toContain('toasterId: "bnpl-alerts"');
    expect(alertToasts).toContain("duration: Infinity");
    expect(alertToasts).toContain("activeToastIds.current.delete(id)");
    expect(alertToasts).toContain("onDismiss");
  });

  it("keeps the due-soon reminder hidden when the reminder view has no items", () => {
    expect(reminder).toContain("if (reminders.length === 0) return null");
    expect(reminder).toContain("Payment reminder");
  });

  it("keeps the overdue notice, month navigation, empty month copy and existing payment review action", () => {
    expect(page).toContain("Overdue installments");
    expect(page).toContain("overduePlatformPaymentSummary");
    expect(page).toContain("setSelectedMonth(overdue.earliestMonth)");
    expect(page).toContain("overduePlatformPaymentSummary(v.platformGroups, today)");
    expect(page).toContain('aria-label="Previous month"');
    expect(page).toContain('aria-label="Next month"');
    expect(page).toContain("Nothing due in {formatMonth(selectedMonth)}.");
    expect(page).toContain("Review platform payment");
  });
  it("uses v.committed for alerts and renders only the highest applicable tier", () => {
    expect(page).toContain("due={v.committed}");
    expect(alertToasts).toContain("bnplOverspendingAlerts(budget, due)");
    expect(page).not.toContain("bnplMonthUnpaidAmount");
    expect(page).not.toContain("budget-left");
    expect(alertToasts).toContain("alerts?.reaches100Percent");
    expect(alertToasts).toContain("alerts?.reaches80Percent");
  });

  it("prevents backslash-escaped quotes in JSX text across every TSX file under src", () => {
    const violations = collectTsxFiles(resolve(process.cwd(), "src")).flatMap((path) => {
      const source = readFileSync(path, "utf8");
      return [...source.matchAll(/>([^<{]*?)\\(["'])/gs)].map((match) => ({
        path,
        text: match[0],
      }));
    });
    expect(violations).toEqual([]);
  });

  it("mounts exactly one shared default toaster above mobile controls", () => {
    const mounts = collectTsxFiles(resolve(process.cwd(), "src")).flatMap((path) => {
      const source = readFileSync(path, "utf8");
      return [...source.matchAll(/<Toaster\b[^>]*>/g)].map((match) => ({
        path,
        tag: match[0],
      }));
    });
    const defaultMounts = mounts.filter(({ tag }) => !tag.includes('id="bnpl-alerts"'));
    expect(defaultMounts).toHaveLength(1);
    expect(defaultMounts[0]?.path).toBe(resolve(process.cwd(), "src/routes/_shell.tsx"));
    const shell = read("src/routes/_shell.tsx");
    expect(shell).toContain('position="bottom-center"');
    expect(shell).toContain("offset={{ bottom: 24");
    expect(shell).toContain('mobileOffset={{ bottom: "calc(144px + env(safe-area-inset-bottom))"');
    expect(shell).toContain("min-h-16 flex-col items-center");
    expect(shell).toContain('className="button-primary fixed bottom-20 right-4');
    expect(shell).toContain("size-14");
    expect(shell).toContain("pb-[env(safe-area-inset-bottom)]");
  });

  it("source-only: warns when valid installments total less than the purchase price", () => {
    expect(planDialog).toContain("installmentsBelowPurchasePrice");
    expect(planDialog).toContain(
      "The installments add up to less than the purchase price. Check the amounts.",
    );
  });

  it("keeps limit save messaging, budget display, due-date labels, and draft guards accurate", () => {
    expect(page).toContain("clearedSavedLimit");
    expect(page).toContain("toast.success(");
    expect(page).toContain('"My limits saved. Empty fields were cleared."');
    expect(page).toContain('"My limits saved."');
    expect(page).toContain("Math.max(0, savedBudget - v.committed)");
    expect(page).toContain("Over budget by");
    expect(page).toContain("formatDate(item.installment.due_date)");
    expect(page).toContain("item.installment.due_date < today");
    expect(page).toContain('limitsEditState.current.mode === "edit"');
    expect(page).toContain("limitsEditState.current.touched");
    expect(calculator).toContain("aria-pressed={installments === term}");
  });
});
