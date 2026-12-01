import { parseAmount } from "./money";

export interface BnplBudgetDraftState {
  value: number | null;
  canSave: boolean;
  unchanged: boolean;
  error: string | null;
}

/** Pure UI state for the Main Space BNPL monthly budget input. Values are integer centavos. */
export function bnplBudgetDraftState(
  input: string,
  savedAmount: number | undefined,
): BnplBudgetDraftState {
  if (!input.trim())
    return { value: null, canSave: false, unchanged: false, error: null };

  const value = parseAmount(input);
  if (value === null) {
    return {
      value: null,
      canSave: false,
      unchanged: false,
      error: "Enter a valid amount with up to two decimal places.",
    };
  }

  const unchanged = savedAmount !== undefined && value === savedAmount;
  return { value, canSave: !unchanged, unchanged, error: null };
}
