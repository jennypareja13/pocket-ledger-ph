import { useMemo, useState } from "react";
import { Field, Select } from "@/components/app/bits";
import { Input } from "@/components/ui/input";
import { formatPHP } from "@/lib/money";
import { borrowOutstandingByPerson, normalizeCounterparty, type BorrowBalance } from "@/lib/borrow";
import type { Category, Tx } from "@/lib/types";

interface Props {
  type: "income" | "expense";
  category: Category;
  transactions: Tx[];
  categories: Category[];
  counterparty: string;
  amount: number | null;
  confirmed: boolean;
  editTransactionId?: string;
  onChange: (value: string) => void;
  onConfirm: (value: boolean) => void;
}

export function BorrowCounterpartyField({
  type,
  category,
  transactions,
  categories,
  counterparty,
  amount,
  confirmed,
  editTransactionId,
  onChange,
  onConfirm,
}: Props) {
  const balances = useMemo(
    () => borrowOutstandingByPerson(transactions, categories, editTransactionId),
    [transactions, categories, editTransactionId],
  );
  const [personMode, setPersonMode] = useState<"existing" | "new">(() =>
    transactions.some(
      (tx) => !tx.deleted && tx.data.type === "expense" && tx.data.category_id === category.id,
    )
      ? "existing"
      : "new",
  );
  const people = useMemo(() => {
    const names = new Map<string, string>();
    [...transactions]
      .filter(
        (tx) => !tx.deleted && tx.data.type === "expense" && tx.data.category_id === category.id,
      )
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .forEach((tx) => {
        const name = tx.data.counterparty?.trim().replace(/\s+/g, " ");
        if (name) {
          const key = normalizeCounterparty(name);
          if (!names.has(key)) names.set(key, name);
        }
      });
    return [...names.entries()].map(([key, name]) => ({ key, name }));
  }, [transactions, category.id]);
  const options = type === "expense" ? people : balances;
  const repaymentOptions = [...balances];
  if (
    type === "income" &&
    editTransactionId &&
    counterparty.trim() &&
    !repaymentOptions.some((person) => person.key === normalizeCounterparty(counterparty))
  ) {
    repaymentOptions.push({
      key: normalizeCounterparty(counterparty),
      name: counterparty.trim().replace(/\\s+/g, " "),
      outstanding: 0,
    });
  }
  const selected = (type === "income" ? repaymentOptions : options).find(
    (person) => person.key === normalizeCounterparty(counterparty),
  );
  const value = selected ? selected.name : type === "expense" ? "__new__" : "";
  const duplicateNewName =
    type === "expense" &&
    personMode === "new" &&
    !!counterparty.trim() &&
    people.some((person) => person.key === normalizeCounterparty(counterparty));
  const repaymentOptions = [...balances];
  if (
    type === "income" &&
    editTransactionId &&
    counterparty.trim() &&
    !repaymentOptions.some((person) => person.key === normalizeCounterparty(counterparty))
  ) {
    repaymentOptions.push({
      key: normalizeCounterparty(counterparty),
      name: counterparty.trim().replace(/\\s+/g, " "),
      outstanding: 0,
    });
  }
  const selectedBalance = balances.find(
    (person) => person.key === normalizeCounterparty(counterparty),
  );
  const over =
    type === "income" &&
    !!selectedBalance &&
    amount !== null &&
    amount > selectedBalance.outstanding;

  return (
    <div className="space-y-3 rounded-lg border border-primary/20 bg-primary/5 p-3">
      <Field
        label={type === "expense" ? "Who borrowed?" : "Who repaid?"}
        htmlFor="borrow-counterparty-select"
        hint={type === "expense" ? "Pick an existing name to avoid typos." : undefined}
      >
        <Select
          id="borrow-counterparty-select"
          value={value}
          onChange={(event) => {
            const nextValue = event.target.value;
            setPersonMode(nextValue === "__new__" ? "new" : "existing");
            onChange(nextValue === "__new__" ? "" : nextValue);
            onConfirm(false);
          }}
          required
        >
          <option value="">Choose a person…</option>
          {(type === "income" ? repaymentOptions : options).map((person) => (
            <option key={person.key} value={person.name}>
              {person.name}
              {type === "income"
                ? ` — ${formatPHP((person as BorrowBalance).outstanding)} owed`
                : ""}
            </option>
          ))}
          {type === "expense" && <option value="__new__">+ New person</option>}
        </Select>
      </Field>
      {type === "expense" && personMode === "new" && (
        <Field label="New person's name" htmlFor="borrow-counterparty">
          <Input
            id="borrow-counterparty"
            value={counterparty}
            onChange={(event) => onChange(event.target.value)}
            maxLength={60}
            required
          />
        </Field>
      )}
      {type === "income" && repaymentOptions.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Nobody owes you money right now. Record a Borrow expense first.
        </p>
      )}
      {duplicateNewName && (
        <p className="text-xs text-muted-foreground">
          This name already exists; their balance will be combined.
        </p>
      )}
      {type === "income" && over && selectedBalance && (
        <div className="space-y-2 text-sm">
          <p role="alert" className="text-warning">
            This repayment is more than the {formatPHP(selectedBalance.outstanding)} still owed.
          </p>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-1 size-4 accent-primary"
              checked={confirmed}
              onChange={(event) => onConfirm(event.target.checked)}
            />
            <span>I understand and want to record the larger repayment.</span>
          </label>
        </div>
      )}
      {type === "expense" && (
        <p className="text-xs text-muted-foreground">
          Lending is not an expense in your reports. To record repayment, add an Income with the
          category Borrow repaid and choose the same name.
        </p>
      )}
    </div>
  );
}
