import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useApp, useSpace } from "@/components/app/AppProvider";
import { BnplPage } from "@/components/app/BnplPage";
import { bnplView } from "@/lib/bnpl-view";
import { setBnplLimits } from "@/lib/bnpl-actions";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));

vi.mock("@/components/app/AppProvider", () => ({
  useApp: vi.fn(),
  useSpace: vi.fn(),
}));
vi.mock("@/components/app/ThemeProvider", () => ({
  useThemePreference: () => ({ theme: "light" }),
}));
vi.mock("@/components/app/BnplAlertToasts", () => ({ BnplAlertToasts: () => null }));
vi.mock("@/components/app/BnplReminderPanel", () => ({ BnplReminderPanel: () => null }));
vi.mock("@/components/app/bnpl-platform-pay-dialog", () => ({ BnplPlatformPayDialog: () => null }));
vi.mock("@/components/app/bnpl-plan-dialog", () => ({ BnplPlanDialog: () => null }));
vi.mock("@/components/app/bnpl-cost-calculator", () => ({ BnplCostCalculator: () => null }));
vi.mock("@/components/app/BnplEditDialogs", () => ({ BnplPlanEditDialog: () => null }));
vi.mock("@/components/ui/sonner", () => ({ Toaster: () => null }));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), dismiss: vi.fn() },
}));
vi.mock("@/lib/bnpl-view", () => ({ bnplView: vi.fn() }));
vi.mock("@/lib/bnpl-actions", () => ({ setBnplLimits: vi.fn() }));

const mockStore = {};
const emptyView = {
  enabled: true,
  month: "2026-12",
  budget: null,
  committed: 0,
  dueCount: 0,
  outstanding: 0,
  upcoming: [],
  platformGroups: [],
  plans: [],
};

function mockSpace(data: Record<string, unknown> = {}) {
  vi.mocked(useSpace).mockReturnValue({
    spaceId: "main",
    space: { id: "main", data },
    categories: [],
  } as never);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useApp).mockReturnValue({
    store: mockStore,
    snap: { loans: [], transactions: [], spaces: [] },
  } as never);
  mockSpace();
  vi.mocked(bnplView).mockReturnValue(emptyView as never);
  vi.mocked(setBnplLimits).mockResolvedValue(undefined);
});

describe("BNPL Learn & Share link", () => {
  it("shows a link to the Learning Center", () => {
    render(<BnplPage />);
    expect(screen.getByRole("link", { name: /Learn & Share: smarter BNPL habits/ })).toHaveAttribute(
      "href",
      "/learn",
    );
  });
});

describe("My limits UI", () => {
  it("moves from edit to preview when saved limits exist, and returns to edit on request", async () => {
    mockSpace({ bnpl_monthly_allowance: 10_000, bnpl_budget: 2_000 });
    render(<BnplPage />);

    expect(await screen.findByText("Monthly allowance")).toBeInTheDocument();
    expect(screen.getByText("BNPL monthly budget")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText("Monthly allowance (₱)")).toBeInTheDocument();
    expect(screen.getByLabelText("BNPL monthly budget (₱)")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(await screen.findByText("Monthly allowance")).toBeInTheDocument();
  });

  it("shows advice after Save and saves the suggested amount when Use is selected", async () => {
    render(<BnplPage />);

    fireEvent.change(screen.getByLabelText("Monthly allowance (₱)"), {
      target: { value: "100.00" },
    });
    fireEvent.change(screen.getByLabelText("BNPL monthly budget (₱)"), {
      target: { value: "30.00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save my limits" }));

    expect(await screen.findByText(/Your suggested maximum is/)).toBeInTheDocument();
    const useSuggested = screen.getByRole("button", { name: /Use/ });
    expect(useSuggested).toHaveTextContent("₱20.00");
    fireEvent.click(useSuggested);

    await waitFor(() => {
      expect(setBnplLimits).toHaveBeenCalledWith(mockStore, "main", {
        monthlyAllowance: 10_000,
        monthlyBudget: 2_000,
      });
    });
  });
});
