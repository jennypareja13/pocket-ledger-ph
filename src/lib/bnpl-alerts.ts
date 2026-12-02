export interface BnplOverspendingAlerts {
  budget: number;
  due: number;
  percent: number;
  reaches80Percent: boolean;
  reaches100Percent: boolean;
}

/** Thresholds use integer centavos; callers supply v.committed for the current Manila month. */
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

  return {
    budget,
    due,
    percent: Number(((due / budget) * 100).toFixed(2)),
    reaches80Percent: due * 100 >= budget * 80,
    reaches100Percent: due >= budget,
  };
}

export type BnplAlertType = "80-percent" | "100-percent";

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
