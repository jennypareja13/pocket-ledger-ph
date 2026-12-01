import type { PlatformDueGroup } from "./bnpl-view";

export interface PlatformPaymentMonthBounds {
  firstMonth: string;
  lastMonth: string;
}

export interface OverduePlatformPaymentSummary {
  count: number;
  total: number;
  earliestMonth: string;
}

function isMonth(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && Number(value.slice(0, 4)) > 0;
}

function monthIndex(value: string): number {
  return Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7)) - 1;
}

function monthFromIndex(value: number): string {
  const year = Math.floor(value / 12);
  const month = (value % 12) + 1;
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

/** Groups the already remaining-only provider groups by civil YYYY-MM month. */
export function groupPlatformPaymentsByMonth(
  groups: readonly PlatformDueGroup[],
): Map<string, PlatformDueGroup[]> {
  const grouped = new Map<string, PlatformDueGroup[]>();
  for (const group of groups) {
    if (!isMonth(group.month)) continue;
    const monthGroups = grouped.get(group.month) ?? [];
    monthGroups.push(group);
    grouped.set(group.month, monthGroups);
  }
  return new Map(
    [...grouped.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, monthGroups]) => [
        month,
        [...monthGroups].sort((a, b) => a.provider.localeCompare(b.provider)),
      ]),
  );
}

/** Earlier-month unpaid installments remain visible even when another month is selected. */
export function overduePlatformPaymentSummary(
  groups: readonly PlatformDueGroup[],
  selectedMonth: string,
): OverduePlatformPaymentSummary | null {
  if (!isMonth(selectedMonth)) return null;
  const earlier = groups.filter((group) => isMonth(group.month) && group.month < selectedMonth);
  const count = earlier.reduce((sum, group) => sum + group.items.length, 0);
  if (count === 0) return null;
  return {
    count,
    total: earlier.reduce((sum, group) => sum + group.total, 0),
    earliestMonth: earlier.reduce(
      (earliest, group) => (group.month < earliest ? group.month : earliest),
      earlier[0]?.month ?? selectedMonth,
    ),
  };
}

/** Earliest month that still has at least one unpaid installment. */
export function earliestUnpaidPlatformMonth(groups: readonly PlatformDueGroup[]): string | null {
  const months = groups.map((group) => group.month).filter(isMonth);
  return months.length
    ? months.reduce((earliest, month) => (month < earliest ? month : earliest))
    : null;
}

/** Includes the current month so the page can default there even when no payment is due. */
export function platformPaymentMonthBounds(
  groups: readonly PlatformDueGroup[],
  currentMonth: string,
): PlatformPaymentMonthBounds {
  if (!isMonth(currentMonth)) throw new Error("A valid current month is required.");
  const months = groups.map((group) => group.month).filter(isMonth);
  const firstPaymentMonth = months.length
    ? months.reduce((earliest, month) => (month < earliest ? month : earliest))
    : currentMonth;
  const lastPaymentMonth = months.length
    ? months.reduce((latest, month) => (month > latest ? month : latest))
    : currentMonth;
  return {
    firstMonth: firstPaymentMonth < currentMonth ? firstPaymentMonth : currentMonth,
    lastMonth: lastPaymentMonth > currentMonth ? lastPaymentMonth : currentMonth,
  };
}

/** Moves one civil month and clamps navigation to the first/last permitted month. */
export function shiftPlatformPaymentMonth(
  selectedMonth: string,
  delta: number,
  bounds: PlatformPaymentMonthBounds,
): string {
  if (
    !isMonth(selectedMonth) ||
    !Number.isSafeInteger(delta) ||
    !isMonth(bounds.firstMonth) ||
    !isMonth(bounds.lastMonth) ||
    bounds.firstMonth > bounds.lastMonth
  )
    return selectedMonth;
  const candidate = monthIndex(selectedMonth) + delta;
  return monthFromIndex(
    Math.max(monthIndex(bounds.firstMonth), Math.min(monthIndex(bounds.lastMonth), candidate)),
  );
}
