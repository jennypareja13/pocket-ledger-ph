import { Calculator } from "lucide-react";
import { useMemo, useState } from "react";
import { Field, Select } from "@/components/app/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { scheduleDates } from "@/lib/bnpl";
import { calculateBeforeBuyCost, calculateBnplCostImpact, type BnplFeeMode } from "@/lib/bnpl-cost";
import { formatMonth, isValidDate, todayManila } from "@/lib/dates";
import { formatPHP, parseAmount } from "@/lib/money";

const TERMS = [1, 3, 6, 12] as const;

export function BnplCostCalculator({
  currentMonthDue,
  budget,
  allowance,
}: {
  currentMonthDue: number;
  budget: number | undefined;
  allowance: number | undefined;
}) {
  const today = todayManila();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState("");
  const [installments, setInstallments] = useState<(typeof TERMS)[number]>(3);
  const [feeAmount, setFeeAmount] = useState("");
  const [feeMode, setFeeMode] = useState<BnplFeeMode>("per_installment");
  const [lateFee, setLateFee] = useState("");
  const [firstDueDate, setFirstDueDate] = useState(today);

  const cost = useMemo(() => {
    const parsedPrice = parseAmount(price);
    const parsedFee = feeAmount.trim() ? parseAmount(feeAmount) : undefined;
    const parsedLateFee = lateFee.trim() ? parseAmount(lateFee) : undefined;
    if (parsedPrice === null || parsedFee === null || parsedLateFee === null) return null;
    return calculateBeforeBuyCost({
      price: parsedPrice,
      installments,
      feeAmount: parsedFee,
      feeMode,
      lateFee: parsedLateFee,
    });
  }, [price, installments, feeAmount, feeMode, lateFee]);

  const dates = scheduleDates(firstDueDate, installments);
  const impact =
    cost && isValidDate(firstDueDate)
      ? calculateBnplCostImpact({
          currentMonthDue,
          installmentAmounts: cost.installments,
          dueDates: dates,
          currentMonth: today.slice(0, 7),
          budget,
          allowance,
        })
      : null;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="col-span-2 w-full min-w-0 justify-center gap-1 whitespace-nowrap px-2 text-xs min-[380px]:col-span-1 sm:col-span-1 sm:w-auto sm:flex-none"
        onClick={() => setOpen(true)}
      >
        <Calculator aria-hidden="true" /> Before you buy
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Before you buy</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Field label="Purchase price (₱)" htmlFor="bnpl-calc-price">
              <Input
                id="bnpl-calc-price"
                inputMode="decimal"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                placeholder="e.g. 5000"
              />
            </Field>
            <div className="space-y-2">
              <p className="text-sm font-medium">Number of installments</p>
              <div className="flex flex-wrap gap-2">
                {TERMS.map((term) => (
                  <Button
                    key={term}
                    type="button"
                    size="sm"
                    variant={installments === term ? "default" : "outline"}
                    aria-pressed={installments === term}
                    onClick={() => setInstallments(term)}
                  >
                    {term} {term === 1 ? "month" : "months"}
                  </Button>
                ))}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Fee or interest (₱, optional)" htmlFor="bnpl-calc-fee">
                <Input
                  id="bnpl-calc-fee"
                  inputMode="decimal"
                  value={feeAmount}
                  onChange={(event) => setFeeAmount(event.target.value)}
                  placeholder="0"
                />
              </Field>
              <Field label="Fee applies" htmlFor="bnpl-calc-fee-mode">
                <Select
                  id="bnpl-calc-fee-mode"
                  value={feeMode}
                  onChange={(event) => setFeeMode(event.target.value as BnplFeeMode)}
                >
                  <option value="per_installment">Per installment</option>
                  <option value="total">One total fee</option>
                </Select>
              </Field>
            </div>
            <Field label="Estimated late fee (₱, optional)" htmlFor="bnpl-calc-late-fee">
              <Input
                id="bnpl-calc-late-fee"
                inputMode="decimal"
                value={lateFee}
                onChange={(event) => setLateFee(event.target.value)}
                placeholder="0"
              />
            </Field>
            <Field label="First installment due date" htmlFor="bnpl-calc-first-due">
              <Input
                id="bnpl-calc-first-due"
                type="date"
                value={firstDueDate}
                onChange={(event) => setFirstDueDate(event.target.value)}
              />
            </Field>
            {cost && impact ? (
              <div className="space-y-3 rounded-lg border p-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">First installment</p>
                    <p className="num font-semibold">{formatPHP(cost.installments[0] ?? 0)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total repayment</p>
                    <p className="num font-semibold">{formatPHP(cost.totalRepayment)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Extra cost</p>
                    <p className="num font-semibold">
                      {formatPHP(cost.extraCost)} ({(cost.extraPercentHundredths / 100).toFixed(2)}
                      %)
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Installment months</p>
                    <p className="text-sm font-medium">
                      {dates.map((date) => formatMonth(date.slice(0, 7))).join(", ")}
                    </p>
                  </div>
                </div>
                {cost.lateFee > 0 && (
                  <p className="border-t pt-3 text-sm text-muted-foreground">
                    If you pay one installment late: about{" "}
                    <strong>{formatPHP(cost.lateFee)}</strong> more (total{" "}
                    {formatPHP(cost.totalRepayment + cost.lateFee)})
                  </p>
                )}
                <div className="space-y-1 border-t pt-3">
                  <p className="text-xs font-medium text-muted-foreground">Installment breakdown</p>
                  <ul className="space-y-1 text-sm">
                    {dates.map((date, index) => (
                      <li key={date + index} className="flex justify-between gap-2">
                        <span>{formatMonth(date.slice(0, 7))}</span>
                        <span className="num">{formatPHP(cost.installments[index] ?? 0)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="space-y-1 border-t pt-3">
                  <p className="text-sm font-medium">This month's BNPL budget</p>
                  {budget === undefined ? (
                    <p className="text-sm text-muted-foreground">No BNPL budget set.</p>
                  ) : (
                    <p className="text-sm">
                      {formatPHP(impact.dueAfter)} of {formatPHP(budget)}
                      {impact.budgetPercent === null ? "" : ` · ${impact.budgetPercent}%`}
                    </p>
                  )}
                  <p className="text-sm font-medium">Monthly allowance share</p>
                  {allowance === undefined ? (
                    <p className="text-sm text-muted-foreground">No monthly allowance set.</p>
                  ) : (
                    <p className="text-sm">
                      {formatPHP(impact.dueAfter)} of {formatPHP(allowance)}
                      {impact.allowancePercent === null ? "" : ` · ${impact.allowancePercent}%`}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Enter a valid purchase price, fees, and first due date to see an estimate.
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              Estimate only. Assumes installments are monthly, starting on the selected first due
              date. This calculator does not create a plan or record.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
