import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarClock, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { useApp, useSpace } from "@/components/app/AppProvider";
import { Bar, Empty, Field, PageHeader, Panel, Stat } from "@/components/app/bits";
import { BnplPlatformPayDialog } from "@/components/app/bnpl-platform-pay-dialog";
import { BnplPlanDialog } from "@/components/app/bnpl-plan-dialog";
import { BnplReminderPanel } from "@/components/app/BnplReminderPanel";
import { BnplPlanEditDialog } from "@/components/app/BnplEditDialogs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { APP_NAME } from "@/lib/config";
import { bnplView, type PlatformDueGroup } from "@/lib/bnpl-view";
import { formatMonth, todayManila } from "@/lib/dates";
import { centsToInput, formatPHP } from "@/lib/money";
import { bnplBudgetSaveState } from "@/lib/bnpl-budget-state";
import { setBnplBudget } from "@/lib/bnpl-actions";
import {
  bnplAlertDismissalKey,
  bnplMonthUnpaidAmount,
  bnplOverspendingAlerts,
} from "@/lib/bnpl-alerts";
import { bnplPaidAmounts } from "@/lib/selectors";
import type { Loan } from "@/lib/types";
import { Card, CoinStack, Vault } from "@/components/app/illustrations";

export const Route = createFileRoute("/_shell/bnpl")({
  head: () => ({
    meta: [
      { title: `Buy now, pay later — ${APP_NAME}` },
      {
        name: "description",
        content: "Track BNPL plans, monthly installments and what you still owe.",
      },
      { property: "og:title", content: `Buy now, pay later — ${APP_NAME}` },
      {
        property: "og:description",
        content: "Track BNPL plans, monthly installments and what you still owe.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BnplPage,
});

function BnplPage() {
  const { store, snap } = useApp();
  const { spaceId, space } = useSpace();
  const [creating, setCreating] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Loan | null>(null);
  const [budgetDraft, setBudgetDraft] = useState("");
  const [budgetBusy, setBudgetBusy] = useState(false);
  const [budgetSaved, setBudgetSaved] = useState(false);
  const [budgetTouched, setBudgetTouched] = useState(false);
  const [alertDismissed, setAlertDismissed] = useState(false);
  const [paying, setPaying] = useState<PlatformDueGroup | null>(null);
  const today = todayManila();
  const v = useMemo(() => bnplView(snap, spaceId ?? "", today), [snap, spaceId, today]);
  const savedBudget = space?.data.bnpl_budget;
  const budgetState = bnplBudgetSaveState(budgetDraft, savedBudget, budgetBusy);
  const mainPlans = snap.loans
    .filter((plan) => plan.space_id === spaceId && plan.data.module === "bnpl" && !!plan.data.bnpl)
    .map((plan) => ({ data: { bnpl: plan.data.bnpl } }));
  const paidAmounts = bnplPaidAmounts(
    snap.transactions.filter((transaction) => transaction.space_id === spaceId),
  );
  const monthlyUnpaid = bnplMonthUnpaidAmount(mainPlans, v.month, paidAmounts);
  const alerts = bnplOverspendingAlerts(savedBudget, monthlyUnpaid);
  const alertDismissalKey = spaceId ? bnplAlertDismissalKey(spaceId, v.month) : "";

  useEffect(() => {
    setBudgetDraft(typeof savedBudget === "number" ? centsToInput(savedBudget) : "");
    setBudgetSaved(false);
  }, [space?.id, savedBudget]);

  useEffect(() => {
    if (!alertDismissalKey) {
      setAlertDismissed(false);
      return;
    }
    try {
      setAlertDismissed(window.localStorage.getItem(alertDismissalKey) === "1");
    } catch {
      setAlertDismissed(false);
    }
  }, [alertDismissalKey]);

  function dismissOverspendingAlert() {
    if (alertDismissalKey) {
      try {
        window.localStorage.setItem(alertDismissalKey, "1");
      } catch {
        // Keep the dismissal for this render if browser storage is unavailable.
      }
    }
    setAlertDismissed(true);
  }

  useEffect(() => {
    if (!budgetSaved) return;
    const timeout = window.setTimeout(() => setBudgetSaved(false), 2200);
    return () => window.clearTimeout(timeout);
  }, [budgetSaved]);

  async function saveBudget(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!store || !space || !v.enabled || !budgetState.canSave || budgetState.amount === null)
      return;
    setBudgetBusy(true);
    setBudgetSaved(false);
    try {
      await setBnplBudget(store, space.id, budgetState.amount);
      setBudgetDraft(centsToInput(budgetState.amount));
      setBudgetTouched(false);
      setBudgetSaved(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save the BNPL budget.");
    } finally {
      setBudgetBusy(false);
    }
  }

  async function removeBudget() {
    if (!store || !space || !v.enabled) return;
    setBudgetBusy(true);
    setBudgetSaved(false);
    try {
      await setBnplBudget(store, space.id, null);
      setBudgetDraft("");
      setBudgetTouched(false);
      toast.success("BNPL budget removed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not remove the BNPL budget.");
    } finally {
      setBudgetBusy(false);
    }
  }

  if (!v.enabled)
    return (
      <>
        <PageHeader title="Buy now, pay later" />
        <Empty
          icon={<CalendarClock />}
          illustration={<Vault className="size-14" />}
          title="BNPL isn't available here"
        >
          BNPL works only in a Main Space with it turned on. Switch to your Main Space, or turn it
          on in{" "}
          <Link to="/settings" className="underline">
            Settings
          </Link>
          .
        </Empty>
      </>
    );

  return (
    <>
      <PageHeader
        title="Buy now, pay later"
        subtitle={`Payments are only marked paid when you confirm them. ${formatMonth(v.month)}.`}
        actions={
          <Button onClick={() => setCreating(true)}>
            <Plus /> New plan
          </Button>
        }
      />
      {alerts && !alertDismissed && (
        <Panel className="mb-4 border-warning/40 bg-warning/10">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium">
                {alerts.reaches100Percent
                  ? "This month's unpaid BNPL installments reach or exceed your budget."
                  : alerts.reaches80Percent
                    ? "This month's unpaid BNPL installments have reached 80% of your budget."
                    : "This month's unpaid BNPL installments are higher than the budget left after setting them aside."}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {formatPHP(alerts.due)} of {formatPHP(alerts.budget)} ({alerts.percent}%).
              </p>
              {alerts.exceedsBudgetLeft && (
                <p className="mt-1 text-sm text-muted-foreground">
                  The remaining budget after these installments is {formatPHP(alerts.budgetLeft)}.
                </p>
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="shrink-0"
              onClick={dismissOverspendingAlert}
              aria-label="Dismiss this month's BNPL budget alert"
            >
              Dismiss
            </Button>
          </div>
        </Panel>
      )}
      <Panel title="BNPL monthly budget" className="mb-4">
        <p className="text-sm text-muted-foreground">
          Set one monthly limit shared by all BNPL providers. This budget is separate from category
          budgets.
        </p>
        <form onSubmit={saveBudget} className="mt-4 flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1">
            <Field label="Monthly limit (₱)" htmlFor="bnpl-monthly-budget">
              <Input
                id="bnpl-monthly-budget"
                inputMode="decimal"
                value={budgetDraft}
                onChange={(event) => {
                  setBudgetDraft(event.target.value);
                  setBudgetTouched(true);
                  setBudgetSaved(false);
                }}
                placeholder="e.g. 5000"
                aria-invalid={budgetTouched && budgetState.invalid}
                aria-describedby="bnpl-budget-feedback"
              />
            </Field>
            <p id="bnpl-budget-feedback" className="mt-1 min-h-5 text-xs" aria-live="polite">
              {budgetTouched && budgetState.invalid ? (
                <span className="text-destructive">
                  Enter a valid amount with up to two decimal places.
                </span>
              ) : budgetSaved ? (
                <span className="text-teal-600 dark:text-teal-300">Saved ✓</span>
              ) : null}
            </p>
          </div>
          <Button type="submit" disabled={!budgetState.canSave}>
            {budgetBusy ? "Saving…" : "Save BNPL budget"}
          </Button>
          {typeof savedBudget === "number" && (
            <Button type="button" variant="outline" disabled={budgetBusy} onClick={removeBudget}>
              Remove budget
            </Button>
          )}
        </form>
      </Panel>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label="Unpaid this month" value={v.committed} hint={`${v.dueCount} installment(s)`} />
        <Stat
          label="Budget left this month"
          value={v.budget ? v.budget.remaining : 0}
          hint={v.budget ? `of ${formatPHP(v.budget.limit)}` : "No BNPL budget set"}
        />
        <Stat label="Still owed in total" value={v.outstanding} hint="All unpaid installments" />
      </div>
      {v.budget && (
        <Panel className="mb-4">
          <Bar pct={v.budget.pct} over={v.budget.over} />
          {v.budget.over ? (
            <p role="alert" className="mt-2 text-sm font-medium text-expense">
              This month's installments are over your BNPL budget by{" "}
              {formatPHP(-v.budget.remaining)}.
            </p>
          ) : v.budget.pct > 85 ? (
            <p className="mt-2 text-sm text-foreground">
              You're close to your BNPL budget for this month.
            </p>
          ) : null}
        </Panel>
      )}
      <BnplReminderPanel spaceId={spaceId ?? ""} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Platform payments">
          {v.platformGroups.length === 0 ? (
            <Empty
              icon={<CalendarClock />}
              illustration={<CoinStack className="size-14" />}
              title="No unpaid installments."
            />
          ) : (
            <ul className="divide-y">
              {v.platformGroups.map((group) => (
                <li
                  key={group.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{group.provider}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatMonth(group.month)} · {group.items.length} item(s) ·{" "}
                      {group.items.map((item) => item.label).join(", ")}
                    </p>
                    <p className="num mt-1 text-sm font-semibold">
                      {formatPHP(group.total)} remaining
                    </p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setPaying(group)}>
                    Review platform payment
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Active plans">
          {v.plans.length === 0 ? (
            <Empty
              icon={<CalendarClock />}
              illustration={<Card className="size-14" />}
              title={'No active plans yet. Add one with "New plan".'}
            />
          ) : (
            <ul className="space-y-4">
              {v.plans.map((p) => (
                <li key={p.plan.id}>
                  <div className="mb-1 flex justify-between gap-2 text-sm">
                    <span className="font-medium">
                      {p.plan.data.label} · {p.plan.data.bnpl?.provider}
                    </span>
                    <span className="num">{formatPHP(p.owed)} left</span>
                  </div>
                  <Bar pct={p.total ? Math.round((p.paidCount / p.total) * 100) : 0} />
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                      {p.paidCount} of {p.total} paid
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setEditingPlan(p.plan)}
                    >
                      <Pencil className="size-3.5" /> Edit
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <BnplPlanDialog open={creating} onOpenChange={setCreating} />
      <BnplPlanEditDialog plan={editingPlan} onClose={() => setEditingPlan(null)} />
      <BnplPlatformPayDialog group={paying} onClose={() => setPaying(null)} />
    </>
  );
}
