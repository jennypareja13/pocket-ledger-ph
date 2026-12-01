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

/** Device-local dismissal, isolated by Main Space and Asia/Manila calendar month. */
export function bnplAlertDismissalKey(spaceId: string, month: string): string {
  return `pocketvault:bnpl-alert-dismissed:v1:${encodeURIComponent(spaceId)}:${month}`;
}
