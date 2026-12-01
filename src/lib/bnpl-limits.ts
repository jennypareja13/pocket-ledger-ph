import { parseAmount } from "./money";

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

export interface BnplNewPlanLimitImpact {
  outstandingAfter: number;
  outstandingOverBy: number;
  monthlyDueAfter: number;
  monthlyBudgetOverBy: number;
  needsConfirmation: boolean;
}

/** Advisory confirmation amounts for a proposed plan; all inputs and outputs are centavos. */
export function bnplNewPlanLimitImpact(input: {
  currentOutstanding: number;
  newPlanTotal: number;
  maxOutstanding: number | undefined;
  currentMonthDue: number;
  newMonthDue: number;
  monthlyBudget: number | undefined;
}): BnplNewPlanLimitImpact | null {
  const amounts = [
    input.currentOutstanding,
    input.newPlanTotal,
    input.currentMonthDue,
    input.newMonthDue,
  ];
  if (amounts.some((value) => !Number.isSafeInteger(value) || value < 0)) return null;
  if (
    input.maxOutstanding !== undefined &&
    (!Number.isSafeInteger(input.maxOutstanding) || input.maxOutstanding < 0)
  )
    return null;
  if (
    input.monthlyBudget !== undefined &&
    (!Number.isSafeInteger(input.monthlyBudget) || input.monthlyBudget < 0)
  )
    return null;

  const outstandingAfter = input.currentOutstanding + input.newPlanTotal;
  const monthlyDueAfter = input.currentMonthDue + input.newMonthDue;
  const outstandingOverBy =
    input.maxOutstanding === undefined
      ? 0
      : Math.max(0, outstandingAfter - input.maxOutstanding);
  const monthlyBudgetOverBy =
    input.monthlyBudget === undefined
      ? 0
      : Math.max(0, monthlyDueAfter - input.monthlyBudget);
  return {
    outstandingAfter,
    outstandingOverBy,
    monthlyDueAfter,
    monthlyBudgetOverBy,
    needsConfirmation: outstandingOverBy > 0 || monthlyBudgetOverBy > 0,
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
