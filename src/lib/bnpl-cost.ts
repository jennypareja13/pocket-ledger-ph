import { evenSplit } from "./bnpl-view";
import { monthOf } from "./bnpl";
import { isValidDate } from "./dates";

import { MAX_CENTAVOS } from "./money";
const validMoney = (value: number) =>
  Number.isSafeInteger(value) && value >= 0 && value <= MAX_CENTAVOS;

export type BnplFeeMode = "per_installment" | "total";

export interface BeforeBuyCostInput {
  price: number;
  installments: 1 | 3 | 6 | 12;
  feeAmount?: number | undefined;
  feeMode: BnplFeeMode;
  lateFee?: number | undefined;
}

export interface BeforeBuyCostResult {
  price: number;
  feeTotal: number;
  lateFee: number;
  extraCost: number;
  totalRepayment: number;
  extraPercentHundredths: number;
  installments: number[];
}

export function calculateBeforeBuyCost(
  input: BeforeBuyCostInput,
): BeforeBuyCostResult | null {
  if (
    !validMoney(input.price) ||
    input.price <= 0 ||
    ![1, 3, 6, 12].includes(input.installments) ||
    (input.feeAmount !== undefined && !validMoney(input.feeAmount)) ||
    (input.lateFee !== undefined && !validMoney(input.lateFee)) ||
    !["per_installment", "total"].includes(input.feeMode)
  )
    return null;

  const feeAmount = input.feeAmount ?? 0;
  const feeTotal =
    input.feeMode === "per_installment" ? feeAmount * input.installments : feeAmount;
  const lateFee = input.lateFee ?? 0;
  const extraCost = feeTotal + lateFee;
  const totalRepayment = input.price + extraCost;
  if (!validMoney(feeTotal) || !validMoney(extraCost) || !validMoney(totalRepayment)) return null;
  const extraPercentHundredths = percentHundredths(extraCost, input.price);
  if (extraPercentHundredths === null) return null;
  const installments = evenSplit(totalRepayment, input.installments);
  if (installments.length !== input.installments) return null;

  return {
    price: input.price,
    feeTotal,
    lateFee,
    extraCost,
    totalRepayment,
    extraPercentHundredths,
    installments,
  };
}

export interface BnplCostImpact {
  newDueThisMonth: number;
  dueAfter: number;
  budgetPercent: number | null;
  budgetOver: boolean;
  allowancePercent: number | null;
  allowanceOver: boolean;
}

function percentHundredths(amount: number, base: number): number | null {
  const rounded = (BigInt(amount) * 10_000n + BigInt(base) / 2n) / BigInt(base);
  return rounded <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(rounded) : null;
}

function percentOf(amount: number, limit: number | undefined): number | null {
  if (limit === undefined || !validMoney(limit)) return null;
  return limit === 0 ? (amount > 0 ? 100 : 0) : Math.round((amount * 100) / limit);
}

export function calculateBnplCostImpact(input: {
  currentMonthDue: number;
  installmentAmounts: number[];
  dueDates: string[];
  currentMonth: string;
  budget: number | undefined;
  allowance: number | undefined;
}): BnplCostImpact | null {
  if (
    !validMoney(input.currentMonthDue) ||
    input.installmentAmounts.length !== input.dueDates.length ||
    input.installmentAmounts.some((amount) => !validMoney(amount)) ||
    input.dueDates.some((date) => !isValidDate(date)) ||
    !/^\d{4}-(0[1-9]|1[0-2])$/.test(input.currentMonth)
  )
    return null;
  const newDueThisMonth = input.installmentAmounts.reduce(
    (sum, amount, index) =>
      monthOf(input.dueDates[index] ?? "") === input.currentMonth ? sum + amount : sum,
    0,
  );
  const dueAfter = input.currentMonthDue + newDueThisMonth;
  if (!validMoney(dueAfter)) return null;
  if (input.budget !== undefined && !validMoney(input.budget)) return null;
  if (input.allowance !== undefined && !validMoney(input.allowance)) return null;
  return {
    newDueThisMonth,
    dueAfter,
    budgetPercent: percentOf(dueAfter, input.budget),
    budgetOver: input.budget !== undefined && dueAfter > input.budget,
    allowancePercent: percentOf(dueAfter, input.allowance),
    allowanceOver: input.allowance !== undefined && dueAfter > input.allowance,
  };
}

export interface BnplPlanCostSummary {
  totalRepayment: number;
  purchasePrice: number;
  extraCost: number;
  extraPercentHundredths: number | null;
  installments: number[];
  impact: BnplCostImpact;
}

export function summarizeBnplPlanCost(input: {
  purchasePrice: number | undefined;
  installmentAmounts: number[];
  dueDates: string[];
  currentMonthDue: number;
  currentMonth: string;
  budget: number | undefined;
  allowance: number | undefined;
}): BnplPlanCostSummary | null {
  if (
    input.installmentAmounts.length === 0 ||
    input.installmentAmounts.some((amount) => !validMoney(amount)) ||
    (input.purchasePrice !== undefined &&
      (!validMoney(input.purchasePrice) || input.purchasePrice <= 0))
  )
    return null;
  const totalRepayment = input.installmentAmounts.reduce((sum, amount) => sum + amount, 0);
  if (!validMoney(totalRepayment)) return null;
  const purchasePrice = input.purchasePrice ?? totalRepayment;
  if (purchasePrice > totalRepayment) return null;
  const extraCost = totalRepayment - purchasePrice;
  const impact = calculateBnplCostImpact({
    currentMonthDue: input.currentMonthDue,
    installmentAmounts: input.installmentAmounts,
    dueDates: input.dueDates,
    currentMonth: input.currentMonth,
    budget: input.budget,
    allowance: input.allowance,
  });
  if (!impact) return null;
  return {
    totalRepayment,
    purchasePrice,
    extraCost,
    extraPercentHundredths: percentHundredths(extraCost, purchasePrice),
    installments: input.installmentAmounts,
    impact,
  };
}
