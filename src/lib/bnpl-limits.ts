import { parseAmount } from "./money";

export const SUGGESTED_BNPL_SHARE_OF_ALLOWANCE = 0.2; // General guideline, not a spending rule.

export interface BnplLimitProgress {
  amount: number;
  limit: number;
  percent: number;
  over: boolean;
  remaining: number;
}

export function bnplLimitProgress(
  amount: number,
  limit: number | undefined,
): BnplLimitProgress | null {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    (limit !== undefined && (!Number.isSafeInteger(limit) || limit < 0))
  )
    return null;
  if (limit === undefined) return null;
  return {
    amount,
    limit,
    percent: limit === 0 ? (amount > 0 ? 100 : 0) : Math.round((amount * 100) / limit),
    over: amount > limit,
    remaining: Math.max(0, limit - amount),
  };
}

/** Suggested maximum, rounded down to whole pesos; input and output are centavos. */
export function suggestedBnplBudget(monthlyAllowance: number | undefined): number | null {
  if (
    monthlyAllowance === undefined ||
    !Number.isSafeInteger(monthlyAllowance) ||
    monthlyAllowance < 0
  )
    return null;
  const sharePercent = BigInt(Math.round(SUGGESTED_BNPL_SHARE_OF_ALLOWANCE * 100));
  const wholePesos = (BigInt(monthlyAllowance) * sharePercent) / 10_000n;
  return Number(wholePesos * 100n);
}

/** Amount by which a proposed budget exceeds the suggested maximum, in centavos. */
export function bnplBudgetOverBy(
  budget: number | undefined,
  suggestedMaximum: number | null,
): number | null {
  if (
    budget === undefined ||
    !Number.isSafeInteger(budget) ||
    budget < 0 ||
    suggestedMaximum === null ||
    !Number.isSafeInteger(suggestedMaximum) ||
    suggestedMaximum < 0
  )
    return null;
  return Math.max(0, budget - suggestedMaximum);
}

/** Progress for the saved BNPL budget as a share of the saved monthly allowance. */
export function bnplBudgetAllowanceProgress(
  budget: number | undefined,
  allowance: number | undefined,
): BnplLimitProgress | null {
  if (budget === undefined) return null;
  return bnplLimitProgress(budget, allowance);
}

export interface BnplNewPlanLimitImpact {
  monthlyDueAfter: number;
  monthlyBudgetOverBy: number;
  needsConfirmation: boolean;
}

/** Advisory confirmation amounts for a proposed plan; all inputs and outputs are centavos. */
export function bnplNewPlanLimitImpact(input: {
  currentMonthDue: number;
  newMonthDue: number;
  monthlyBudget: number | undefined;
}): BnplNewPlanLimitImpact | null {
  const amounts = [input.currentMonthDue, input.newMonthDue];
  if (amounts.some((value) => !Number.isSafeInteger(value) || value < 0)) return null;
  if (
    input.monthlyBudget !== undefined &&
    (!Number.isSafeInteger(input.monthlyBudget) || input.monthlyBudget < 0)
  )
    return null;

  const monthlyDueAfter = input.currentMonthDue + input.newMonthDue;
  if (!Number.isSafeInteger(monthlyDueAfter)) return null;
  const monthlyBudgetOverBy =
    input.monthlyBudget === undefined ? 0 : Math.max(0, monthlyDueAfter - input.monthlyBudget);
  return {
    monthlyDueAfter,
    monthlyBudgetOverBy,
    needsConfirmation: monthlyBudgetOverBy > 0,
  };
}

export interface BnplLimitInputState {
  amount: number | null;
  invalid: boolean;
  unchanged: boolean;
  canSave: boolean;
}

export function bnplLimitInputState(
  input: string,
  savedAmount: number | undefined,
  busy = false,
): BnplLimitInputState {
  const amount = input.trim() === "" ? null : parseAmount(input);
  const invalid = input.trim() !== "" && amount === null;
  const unchanged = !invalid && amount === (savedAmount ?? null);
  return {
    amount,
    invalid,
    unchanged,
    canSave: !busy && !invalid && !unchanged,
  };
}
