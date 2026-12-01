import { parseAmount } from "./money";

export interface BnplBudgetSaveState {
  amount: number | null;
  invalid: boolean;
  unchanged: boolean;
  canSave: boolean;
}

export function bnplBudgetSaveState(
  input: string,
  savedAmount: number | undefined,
  busy = false,
): BnplBudgetSaveState {
  const amount = parseAmount(input);
  const invalid = amount === null;
  const unchanged = amount !== null && amount === savedAmount;
  return {
    amount,
    invalid,
    unchanged,
    canSave: !busy && !invalid && !unchanged,
  };
}
