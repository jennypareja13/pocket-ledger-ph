import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { BorrowCounterpartyField } from "@/components/app/BorrowCounterpartyField";
import type { Category, Tx } from "@/lib/types";

const borrow = {
  id: "borrow",
  space_id: "main",
  data: { name: "Borrow", type: "expense", system: "borrow" },
} as Category;
const repaid = {
  id: "repaid",
  space_id: "main",
  data: { name: "Borrow repaid", type: "income", system: "borrow_repaid" },
} as Category;

function tx(
  id: string,
  type: "expense" | "income",
  categoryId: string,
  counterparty: string,
  amount: number,
): Tx {
  return {
    id,
    space_id: "main",
    deleted: false,
    created_at: `2026-12-0${id}T00:00:00.000Z`,
    data: {
      type,
      category_id: categoryId,
      counterparty,
      amount,
      date: "2026-12-01",
      account_id: "cash",
      entries: [],
    },
  } as unknown as Tx;
}

describe("Borrow counterparty fields", () => {
  it("offers prior Borrow names and a New person option for an expense", () => {
    render(
      <BorrowCounterpartyField
        type="expense"
        category={borrow}
        categories={[borrow, repaid]}
        transactions={[tx("1", "expense", borrow.id, "Ana Cruz", 10_000)]}
        counterparty=""
        amount={10_000}
        confirmed={false}
        onChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    expect(screen.getByRole("option", { name: "Ana Cruz" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "+ New person" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Who borrowed?"), {
      target: { value: "__new__" },
    });
    expect(screen.getByLabelText("New person's name")).toBeInTheDocument();
  });

  it("lists only people with positive outstanding balances for repayments", () => {
    render(
      <BorrowCounterpartyField
        type="income"
        category={repaid}
        categories={[borrow, repaid]}
        transactions={[
          tx("1", "expense", borrow.id, "Ana", 10_000),
          tx("2", "income", repaid.id, "Ana", 10_000),
          tx("3", "expense", borrow.id, "Ben", 20_000),
          tx("4", "income", repaid.id, "Ben", 5_000),
        ]}
        counterparty=""
        amount={1_000}
        confirmed={false}
        onChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    expect(screen.queryByRole("option", { name: /Ana/ })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: /Ben — ₱150.00 owed/ })).toBeInTheDocument();
  });

  it("shows the explicit confirmation control when repayment exceeds the amount owed", () => {
    render(
      <BorrowCounterpartyField
        type="income"
        category={repaid}
        categories={[borrow, repaid]}
        transactions={[tx("1", "expense", borrow.id, "Ben", 10_000)]}
        counterparty="Ben"
        amount={12_000}
        confirmed={false}
        onChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("more than the ₱100.00 still owed");
    expect(
      screen.getByRole("checkbox", { name: /I understand and want to record/ }),
    ).toBeInTheDocument();
  });

  it("explains the empty repayment state when nobody has an outstanding balance", () => {
    render(
      <BorrowCounterpartyField
        type="income"
        category={repaid}
        categories={[borrow, repaid]}
        transactions={[]}
        counterparty=""
        amount={1_000}
        confirmed={false}
        onChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    expect(
      screen.getByText("Nobody owes you money right now. Record a Borrow expense first."),
    ).toBeInTheDocument();
  });
  it("keeps the New person input visible while typing a name that temporarily matches an existing person", () => {
    function Harness() {
      const [name, setName] = useState("");
      return (
        <BorrowCounterpartyField
          type="expense"
          category={borrow}
          categories={[borrow, repaid]}
          transactions={[tx("1", "expense", borrow.id, "Ana", 10_000)]}
          counterparty={name}
          amount={10_000}
          confirmed={false}
          onChange={setName}
          onConfirm={vi.fn()}
        />
      );
    }
    render(<Harness />);
    fireEvent.change(screen.getByLabelText("Who borrowed?"), { target: { value: "__new__" } });
    fireEvent.change(screen.getByLabelText("New person's name"), { target: { value: "Ana" } });
    expect(screen.getByLabelText("New person's name")).toBeInTheDocument();
    expect(
      screen.getByText(/This name already exists; their balance will be combined/),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("New person's name"), { target: { value: "Anabel" } });
    expect(screen.getByLabelText("New person's name")).toHaveValue("Anabel");
  });

  it("keeps a fully repaid person selectable while editing the repayment that cleared the debt", () => {
    render(
      <BorrowCounterpartyField
        type="income"
        category={repaid}
        categories={[borrow, repaid]}
        transactions={[
          tx("1", "expense", borrow.id, "Ana", 10_000),
          tx("2", "income", repaid.id, "Ana", 10_000),
        ]}
        counterparty="Ana"
        amount={10_000}
        confirmed={false}
        editTransactionId="2"
        onChange={vi.fn()}
        onConfirm={vi.fn()}
      />,
    );
    expect(screen.getByRole("option", { name: "Ana — ₱100.00 owed" })).toBeInTheDocument();
    expect(
      screen.queryByText("Nobody owes you money right now. Record a Borrow expense first."),
    ).not.toBeInTheDocument();
  });

  it("compares an edited partial repayment against the balance excluding that repayment", () => {
    const transactions = [
      tx("1", "expense", borrow.id, "Ben", 10_000),
      tx("2", "income", repaid.id, "Ben", 3_000),
    ];
    const props = {
      type: "income" as const,
      category: repaid,
      categories: [borrow, repaid],
      transactions,
      counterparty: "Ben",
      confirmed: false,
      editTransactionId: "2",
      onChange: vi.fn(),
      onConfirm: vi.fn(),
    };
    const { rerender } = render(<BorrowCounterpartyField {...props} amount={5_000} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    rerender(<BorrowCounterpartyField {...props} amount={12_000} />);
    expect(screen.getByRole("alert")).toHaveTextContent("more than the ₱100.00 still owed");
  });
});
