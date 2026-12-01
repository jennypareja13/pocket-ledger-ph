export interface BnplOverspendingAlerts {
  budget: number;
  due: number;
  budgetLeft: number;
  percent: number;
  reaches80Percent: boolean;
  reaches100Percent: boolean;
  exceedsBudgetLeft: boolean;
}

/** Thresholds use integer centavos; callers supply unpaid installments for one YYYY-MM month. */
export function bnplOverspendingAlerts(
  budget: number | undefined,
  due: number,
): BnplOverspendingAlerts | null {
  if (
    budget === undefined ||
    !Number.isSafeInteger(budget) ||
    budget <= 0 ||
    !Number.isSafeInteger(due) ||
    due <= 0
  )
    return null;

  const budgetLeft = Math.max(0, budget - due);
  return {
    budget,
    due,
    budgetLeft,
    percent: Math.round((due * 100) / budget),
    reaches80Percent: due * 100 >= budget * 80,
    reaches100Percent: due >= budget,
    exceedsBudgetLeft: due > budgetLeft,
  };
}

export type BnplAlertType = "80-percent" | "100-percent" | "budget-left";

/** Device-local dismissal, isolated by Main Space, Asia/Manila month and alert type. */
export function bnplAlertDismissalKey(
  spaceId: string,
  month: string,
  alertType?: BnplAlertType,
): string {
  const base = `pocketvault:bnpl-alert-dismissed:v1:${encodeURIComponent(spaceId)}:${month}`;
  return alertType ? `${base}:${alertType}` : base;
}

/** A previous month-wide dismissal still suppresses all alert types for that month. */
export function isBnplAlertDismissed(
  dismissedKeys: ReadonlySet<string>,
  spaceId: string,
  month: string,
  alertType: BnplAlertType,
): boolean {
  return (
    dismissedKeys.has(bnplAlertDismissalKey(spaceId, month)) ||
    dismissedKeys.has(bnplAlertDismissalKey(spaceId, month, alertType))
  );
}

export interface BnplAlertPlan {
  data: {
    bnpl:
      | {
          cancelled?: boolean | undefined;
          schedule: { id: string; due_date: string; amount: number }[];
        }
      | undefined;
  };
}

/** Sum remaining installments due in one civil calendar month; cancelled plans are excluded. */
export function bnplMonthUnpaidAmount(
  plans: readonly BnplAlertPlan[],
  month: string,
  paidAmounts: ReadonlyMap<string, number>,
): number {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return 0;
  let total = 0;
  for (const plan of plans) {
    const bnpl = plan.data.bnpl;
    if (!bnpl || bnpl.cancelled) continue;
    for (const installment of bnpl.schedule) {
      if (installment.due_date.slice(0, 7) !== month) continue;
      const paid = paidAmounts.get(installment.id) ?? 0;
      total += Math.max(0, installment.amount - paid);
    }
  }
  return total;
}
