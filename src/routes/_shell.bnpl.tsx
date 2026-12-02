import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CalendarClock, ChevronLeft, ChevronRight, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { useApp, useSpace } from "@/components/app/AppProvider";
import { useThemePreference } from "@/components/app/ThemeProvider";
import { Bar, Empty, Field, PageHeader, Panel, Stat } from "@/components/app/bits";
import { BnplPlatformPayDialog } from "@/components/app/bnpl-platform-pay-dialog";
import { BnplPlanDialog } from "@/components/app/bnpl-plan-dialog";
import { BnplCostCalculator } from "@/components/app/bnpl-cost-calculator";
import { BnplReminderPanel } from "@/components/app/BnplReminderPanel";
import { BnplPlanEditDialog } from "@/components/app/BnplEditDialogs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Toaster } from "@/components/ui/sonner";
import { APP_NAME } from "@/lib/config";
import { bnplView, type PlatformDueGroup } from "@/lib/bnpl-view";
import { formatMonth, todayManila } from "@/lib/dates";
import { centsToInput, formatPHP } from "@/lib/money";
import { setBnplLimits } from "@/lib/bnpl-actions";
import {
  bnplAlertDismissalKey,
  bnplMonthUnpaidAmount,
  bnplOverspendingAlerts,
  isBnplAlertDismissed,
  type BnplAlertType,
} from "@/lib/bnpl-alerts";
import {
  bnplBudgetAllowanceProgress,
  bnplBudgetOverBy,
  bnplLimitInputState,
  bnplLimitProgress,
  suggestedBnplBudget,
} from "@/lib/bnpl-limits";
import { bnplPaidAmounts } from "@/lib/selectors";
import {
  earliestUnpaidPlatformMonth,
  groupPlatformPaymentsByMonth,
  overduePlatformPaymentSummary,
  platformPaymentMonthBounds,
  shiftPlatformPaymentMonth,
} from "@/lib/bnpl-platform-payments";
import type { Loan } from "@/lib/types";
import { Card, CoinStack, Vault } from "@/components/app/illustrations";

const BNPL_ALERT_TYPES: readonly BnplAlertType[] = ["80-percent", "100-percent", "budget-left"];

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
  const { theme } = useThemePreference();
  const { spaceId, space } = useSpace();
  const today = todayManila();
  const [creating, setCreating] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Loan | null>(null);
  const [paying, setPaying] = useState<PlatformDueGroup | null>(null);
  const [allowanceDraft, setAllowanceDraft] = useState("");
  const [budgetDraft, setBudgetDraft] = useState("");
  const [limitsBusy, setLimitsBusy] = useState(false);
  const [limitsTouched, setLimitsTouched] = useState(false);
  const [limitsMode, setLimitsMode] = useState<"edit" | "preview">("edit");
  const [adviceOpen, setAdviceOpen] = useState(false);
  const [dismissedAlertKeys, setDismissedAlertKeys] = useState<Set<string>>(() => new Set());
  const [dismissalsLoaded, setDismissalsLoaded] = useState(false);
  const programmaticAlertDismissals = useRef(new Set<string>());
  const activeAlertToastIds = useRef(new Set<string>());
  const [selectedMonth, setSelectedMonth] = useState(today.slice(0, 7));
  const v = useMemo(() => bnplView(snap, spaceId ?? "", today), [snap, spaceId, today]);
  const savedBudget = space?.data.bnpl_budget;
  const savedAllowance = space?.data.bnpl_monthly_allowance;
  const allowanceState = bnplLimitInputState(allowanceDraft, savedAllowance, limitsBusy);
  const budgetState = bnplLimitInputState(budgetDraft, savedBudget, limitsBusy);
  const dueVsBudget = bnplLimitProgress(v.committed, savedBudget);
  const budgetVsAllowance = bnplBudgetAllowanceProgress(savedBudget, savedAllowance);
  const suggestedMaximum = suggestedBnplBudget(allowanceState.amount ?? undefined);
  const budgetOverBy =
    budgetState.amount !== null && suggestedMaximum !== null
      ? bnplBudgetOverBy(budgetState.amount, suggestedMaximum)
      : null;
  const mainPlans = snap.loans
    .filter(
      (plan) =>
        !plan.deleted &&
        plan.space_id === spaceId &&
        plan.data.module === "bnpl" &&
        !!plan.data.bnpl,
    )
    .map((plan) => ({ data: { bnpl: plan.data.bnpl } }));
  const paidAmounts = bnplPaidAmounts(
    snap.transactions.filter((transaction) => transaction.space_id === spaceId),
  );
  const monthlyUnpaid = bnplMonthUnpaidAmount(mainPlans, v.month, paidAmounts);
  const alerts = useMemo(
    () => bnplOverspendingAlerts(savedBudget, monthlyUnpaid),
    [savedBudget, monthlyUnpaid],
  );
  const alertCandidates = useMemo(() => {
    if (!v.enabled || !spaceId || !dismissalsLoaded || !alerts) return [];
    const candidates: { type: BnplAlertType; title: string; description: string }[] = [
      {
        type: "80-percent",
        title: "This month's unpaid BNPL installments have reached 80% of your budget.",
        description: `${formatPHP(alerts.due)} of ${formatPHP(alerts.budget)} (${alerts.percent}%).`,
      },
      {
        type: "100-percent",
        title: "This month's unpaid BNPL installments reach or exceed your budget.",
        description: `${formatPHP(alerts.due)} of ${formatPHP(alerts.budget)} (${alerts.percent}%).`,
      },
      {
        type: "budget-left",
        title:
          "This month's unpaid BNPL installments are higher than the budget left after setting them aside.",
        description: `The remaining budget after these installments is ${formatPHP(alerts.budgetLeft)}.`,
      },
    ];
    return candidates.filter(
      (item) =>
        (item.type === "80-percent"
          ? alerts.reaches80Percent
          : item.type === "100-percent"
            ? alerts.reaches100Percent
            : alerts.exceedsBudgetLeft) &&
        !isBnplAlertDismissed(dismissedAlertKeys, spaceId, v.month, item.type),
    );
  }, [alerts, dismissedAlertKeys, dismissalsLoaded, spaceId, v.enabled, v.month]);
  const groupedByMonth = useMemo(
    () => groupPlatformPaymentsByMonth(v.platformGroups),
    [v.platformGroups],
  );
  const selectedGroups = groupedByMonth.get(selectedMonth) ?? [];
  const overdue = overduePlatformPaymentSummary(v.platformGroups, selectedMonth);
  const earliestUnpaidMonth = earliestUnpaidPlatformMonth(v.platformGroups);
  const monthBounds = platformPaymentMonthBounds(v.platformGroups, v.month);
  const previousMonth = shiftPlatformPaymentMonth(selectedMonth, -1, monthBounds);
  const nextMonth = shiftPlatformPaymentMonth(selectedMonth, 1, monthBounds);
  const canGoPrevious = previousMonth !== selectedMonth;
  const canGoNext = nextMonth !== selectedMonth;

  useEffect(() => {
    setAllowanceDraft(typeof savedAllowance === "number" ? centsToInput(savedAllowance) : "");
    setBudgetDraft(typeof savedBudget === "number" ? centsToInput(savedBudget) : "");
    setLimitsMode(
      typeof savedAllowance === "number" || typeof savedBudget === "number" ? "preview" : "edit",
    );
    setLimitsTouched(false);
    setAdviceOpen(false);
  }, [space?.id, savedAllowance, savedBudget]);

  useEffect(() => {
    setSelectedMonth(today.slice(0, 7));
  }, [today]);

  useEffect(() => {
    setDismissalsLoaded(false);
    const keys = new Set<string>();
    if (spaceId) {
      try {
        const legacyKey = bnplAlertDismissalKey(spaceId, v.month);
        if (window.localStorage.getItem(legacyKey) === "1") keys.add(legacyKey);
        for (const type of BNPL_ALERT_TYPES) {
          const key = bnplAlertDismissalKey(spaceId, v.month, type);
          if (window.localStorage.getItem(key) === "1") keys.add(key);
        }
      } catch {
        // Alerts remain dismissible for this page view if storage is unavailable.
      }
    }
    setDismissedAlertKeys(keys);
    setDismissalsLoaded(true);
  }, [spaceId, v.month]);

  const dismissAlertToast = useCallback((id: string) => {
    programmaticAlertDismissals.current.add(id);
    toast.dismiss(id);
  }, []);

  useEffect(() => {
    if (!spaceId) return;
    for (const type of BNPL_ALERT_TYPES) {
      const id = bnplAlertToastId(spaceId, v.month, type);
      const candidate = v.enabled ? alertCandidates.find((item) => item.type === type) : undefined;
      if (!candidate) {
        if (activeAlertToastIds.current.has(id)) dismissAlertToast(id);
        continue;
      }
      const dismissalKey = bnplAlertDismissalKey(spaceId, v.month, type);
      activeAlertToastIds.current.add(id);
      toast.warning(candidate.title, {
        id,
        toasterId: "bnpl-alerts",
        position: "top-center",
        description: candidate.description,
        duration: Infinity,
        closeButton: true,
        onDismiss: () => {
          activeAlertToastIds.current.delete(id);
          if (programmaticAlertDismissals.current.delete(id)) return;
          try {
            window.localStorage.setItem(dismissalKey, "1");
          } catch {
            // The alert still stays dismissed for this page view.
          }
          setDismissedAlertKeys((current) => new Set(current).add(dismissalKey));
        },
      });
    }
  }, [alertCandidates, dismissAlertToast, spaceId, v.enabled, v.month]);

  useEffect(
    () => () => {
      if (!spaceId) return;
      for (const type of BNPL_ALERT_TYPES) {
        const id = bnplAlertToastId(spaceId, v.month, type);
        if (activeAlertToastIds.current.has(id)) dismissAlertToast(id);
      }
    },
    [dismissAlertToast, spaceId, v.month],
  );

  async function saveReviewedLimits(budgetOverride?: number) {
    if (!store || !space || !v.enabled || limitsBusy) return;
    const budgetAmount = budgetOverride ?? budgetState.amount;
    if (allowanceState.invalid || budgetState.invalid) return;
    setLimitsBusy(true);
    try {
      await setBnplLimits(store, space.id, {
        monthlyAllowance: allowanceState.amount,
        monthlyBudget: budgetAmount,
      });
      setAdviceOpen(false);
      setLimitsMode("preview");
      setLimitsTouched(false);
      toast.success(
        allowanceState.amount === null || budgetAmount === null
          ? "My limits saved. Empty fields were cleared."
          : "My limits saved.",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save your limits.");
    } finally {
      setLimitsBusy(false);
    }
  }

  function requestSaveLimits(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      !store ||
      !space ||
      !v.enabled ||
      limitsBusy ||
      allowanceState.invalid ||
      budgetState.invalid ||
      (!allowanceState.canSave && !budgetState.canSave)
    )
      return;
    setAdviceOpen(true);
  }

  function editLimits() {
    setAllowanceDraft(typeof savedAllowance === "number" ? centsToInput(savedAllowance) : "");
    setBudgetDraft(typeof savedBudget === "number" ? centsToInput(savedBudget) : "");
    setLimitsTouched(false);
    setAdviceOpen(false);
    setLimitsMode("edit");
  }

  function cancelLimitsEdit() {
    setAllowanceDraft(typeof savedAllowance === "number" ? centsToInput(savedAllowance) : "");
    setBudgetDraft(typeof savedBudget === "number" ? centsToInput(savedBudget) : "");
    setLimitsTouched(false);
    setAdviceOpen(false);
    setLimitsMode("preview");
  }

  function scrollToPlatformPayments() {
    const section = document.getElementById("platform-payments");
    const heading = document.getElementById("platform-payments-heading");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    section?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    heading?.focus({ preventScroll: true });
  }

  if (!v.enabled)
    return (
      <>
        <Toaster
          id="bnpl-alerts"
          theme={theme}
          position="top-center"
          swipeDirections={["left", "right"]}
          closeButton
          visibleToasts={3}
        />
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
      <Toaster
        id="bnpl-alerts"
        theme={theme}
        position="top-center"
        swipeDirections={["left", "right"]}
        closeButton
        visibleToasts={3}
      />
      <PageHeader
        title="Buy now, pay later"
        subtitle={`Payments are only marked paid when you confirm them. ${formatMonth(v.month)}.`}
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <BnplCostCalculator
              currentMonthDue={v.committed}
              budget={savedBudget}
              allowance={savedAllowance}
            />
            <Button
              size="sm"
              className="min-w-0 flex-1 gap-1 px-2 text-xs sm:flex-none"
              onClick={() => setCreating(true)}
            >
              <Plus /> New plan
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-w-0 flex-1 gap-1 px-2 text-xs sm:flex-none"
              onClick={scrollToPlatformPayments}
            >
              Pay
            </Button>
          </div>
        }
      />

      <Panel title="My limits" className="mb-4">
        {limitsMode === "edit" ? (
          <>
            <p className="mb-4 text-sm text-muted-foreground">
              Set a monthly allowance and one BNPL budget shared by all providers.
            </p>
            <form onSubmit={requestSaveLimits} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Monthly allowance (₱)" htmlFor="bnpl-monthly-allowance">
                  <Input
                    id="bnpl-monthly-allowance"
                    inputMode="decimal"
                    value={allowanceDraft}
                    onChange={(event) => {
                      setAllowanceDraft(event.target.value);
                      setLimitsTouched(true);
                      setAdviceOpen(false);
                    }}
                    placeholder="Optional"
                    aria-invalid={limitsTouched && allowanceState.invalid}
                  />
                  {limitsTouched && allowanceState.invalid && (
                    <p className="mt-1 text-xs text-destructive">
                      Enter a valid amount or leave it empty.
                    </p>
                  )}
                </Field>
                <Field label="BNPL monthly budget (₱)" htmlFor="bnpl-monthly-budget">
                  <Input
                    id="bnpl-monthly-budget"
                    inputMode="decimal"
                    value={budgetDraft}
                    onChange={(event) => {
                      setBudgetDraft(event.target.value);
                      setLimitsTouched(true);
                      setAdviceOpen(false);
                    }}
                    placeholder="Optional"
                    aria-invalid={limitsTouched && budgetState.invalid}
                  />
                  {limitsTouched && budgetState.invalid && (
                    <p className="mt-1 text-xs text-destructive">
                      Enter a valid amount or leave it empty.
                    </p>
                  )}
                </Field>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  size="sm"
                  disabled={
                    limitsBusy ||
                    allowanceState.invalid ||
                    budgetState.invalid ||
                    (!allowanceState.canSave && !budgetState.canSave)
                  }
                >
                  Save my limits
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={limitsBusy}
                  onClick={cancelLimitsEdit}
                >
                  Cancel
                </Button>
              </div>
            </form>
            {adviceOpen && (
              <div
                className="mt-4 space-y-3 rounded-xl border border-border/80 bg-muted/30 p-4"
                aria-live="polite"
              >
                {suggestedMaximum === null ? (
                  <p className="text-sm text-muted-foreground">
                    Add your monthly allowance to see a suggested maximum.
                  </p>
                ) : (
                  <>
                    <p className="text-sm">
                      A common guideline is to keep BNPL payments to about one-fifth of your
                      allowance, so you still have enough for food, transport and school. Your
                      suggested maximum is <strong>{formatPHP(suggestedMaximum)}</strong>.
                    </p>
                    {budgetOverBy !== null && budgetOverBy > 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Your budget is {formatPHP(budgetOverBy)} above the suggested maximum.
                      </p>
                    ) : budgetState.amount !== null ? (
                      <p className="text-sm text-muted-foreground">
                        Your budget is within the suggested range.
                      </p>
                    ) : null}
                  </>
                )}
                <div className="flex flex-wrap justify-end gap-2">
                  {suggestedMaximum !== null && budgetOverBy !== null && budgetOverBy > 0 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={limitsBusy}
                      onClick={() => saveReviewedLimits(suggestedMaximum)}
                    >
                      Use {formatPHP(suggestedMaximum)}
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    disabled={limitsBusy || allowanceState.invalid || budgetState.invalid}
                    onClick={() => saveReviewedLimits()}
                  >
                    {budgetOverBy !== null && budgetOverBy > 0 ? "Save as typed" : "Save"}
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <p className="text-xs text-muted-foreground">Monthly allowance</p>
                <p className="num mt-1 text-lg font-semibold">
                  {typeof savedAllowance === "number" ? formatPHP(savedAllowance) : "Not set"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">BNPL monthly budget</p>
                <p className="num mt-1 text-lg font-semibold">
                  {typeof savedBudget === "number" ? formatPHP(savedBudget) : "Not set"}
                </p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {dueVsBudget ? (
                <div className="space-y-2">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="text-muted-foreground">BNPL due this month</span>
                    <span className="num font-medium">
                      {formatPHP(v.committed)} / {formatPHP(dueVsBudget.limit)}
                    </span>
                  </div>
                  <Bar pct={dueVsBudget.percent} over={dueVsBudget.over} />
                  <p className="text-xs text-muted-foreground">
                    {dueVsBudget.percent}% of this month's budget
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Set a BNPL monthly budget to compare this month's due against it.
                </p>
              )}
              {budgetVsAllowance ? (
                <div className="space-y-2">
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="text-muted-foreground">Budget share of allowance</span>
                    <span className="num font-medium">
                      {formatPHP(budgetVsAllowance.amount)} / {formatPHP(budgetVsAllowance.limit)}
                    </span>
                  </div>
                  <Bar pct={budgetVsAllowance.percent} over={budgetVsAllowance.over} />
                  <p className="text-xs text-muted-foreground">
                    {budgetVsAllowance.percent}% of your monthly allowance
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Set a monthly allowance to compare your BNPL budget against it.
                </p>
              )}
            </div>
            <Button type="button" size="sm" variant="outline" onClick={editLimits}>
              <Pencil /> Edit
            </Button>
          </div>
        )}
      </Panel>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label="Unpaid this month" value={v.committed} hint={`${v.dueCount} installment(s)`} />
        <Stat
          label="Budget left this month"
          value={savedBudget === undefined ? 0 : savedBudget - v.committed}
          hint={
            savedBudget === undefined ? "Set a budget in My limits" : `of ${formatPHP(savedBudget)}`
          }
        />
        <Stat label="Still owed in total" value={v.outstanding} />
      </div>

      <BnplReminderPanel spaceId={spaceId ?? ""} />

      <Panel title="Active plans" className="mb-4">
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

      <section
        id="platform-payments"
        aria-labelledby="platform-payments-heading"
        className="scroll-mt-24"
      >
        <Panel
          title={
            <span id="platform-payments-heading" tabIndex={-1} className="outline-none">
              Platform payments
            </span>
          }
        >
          <div className="space-y-4">
            {overdue && earliestUnpaidMonth && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4">
                <div className="min-w-0">
                  <p className="font-semibold">Overdue from earlier months</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {overdue.count} installment(s) · {formatPHP(overdue.total)} remaining
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedMonth(earliestUnpaidMonth)}
                >
                  View earliest overdue month
                </Button>
              </div>
            )}

            <div className="flex items-center justify-center gap-4">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-11"
                aria-label="Previous month"
                disabled={!canGoPrevious}
                onClick={() => setSelectedMonth(previousMonth)}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <p className="min-w-36 text-center font-semibold">{formatMonth(selectedMonth)}</p>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-11"
                aria-label="Next month"
                disabled={!canGoNext}
                onClick={() => setSelectedMonth(nextMonth)}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>

            {selectedGroups.length === 0 ? (
              <p className="py-2 text-sm text-muted-foreground">
                Nothing due in {formatMonth(selectedMonth)}.
              </p>
            ) : (
              <div className="space-y-4">
                {selectedGroups.map((group) => (
                  <section
                    key={group.id}
                    className="space-y-3 rounded-xl border border-border/80 p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="font-semibold">{group.provider}</h3>
                      <p className="num text-sm font-semibold">
                        {formatPHP(group.total)} remaining
                      </p>
                    </div>
                    <ul className="divide-y divide-border/70">
                      {group.items.map((item) => (
                        <li
                          key={item.installment.id}
                          className="flex min-w-0 items-center justify-between gap-3 py-2 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">{item.label}</p>
                            <p className="text-xs text-muted-foreground">
                              Due {item.installment.due_date}
                            </p>
                          </div>
                          <span className="num shrink-0 font-medium">
                            {formatPHP(item.installment.amount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex justify-end">
                      <Button size="sm" variant="outline" onClick={() => setPaying(group)}>
                        Review platform payment
                      </Button>
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        </Panel>
      </section>
              ))}
            </div>
          )}
        </Panel>
      </section>

      <BnplPlanDialog open={creating} onOpenChange={setCreating} />
      <BnplPlanEditDialog plan={editingPlan} onClose={() => setEditingPlan(null)} />
      <BnplPlatformPayDialog group={paying} onClose={() => setPaying(null)} />
    </>
  );
}

function bnplAlertToastId(spaceId: string, month: string, type: BnplAlertType): string {
  return `bnpl-alert:${encodeURIComponent(spaceId)}:${month}:${type}`;
}
