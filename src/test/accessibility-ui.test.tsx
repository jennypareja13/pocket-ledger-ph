import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Bar, Spinner } from "@/components/app/bits";

describe("accessible shared indicators", () => {
  it("gives a budget progress bar a name and clamps its numeric value", () => {
    render(<Bar label="Food budget progress" pct={125} over />);

    const progress = screen.getByRole("progressbar", { name: "Food budget progress" });
    expect(progress).toHaveAttribute("aria-valuenow", "100");
    expect(progress).toHaveAttribute("aria-valuemax", "100");
    expect(progress).toHaveAttribute("aria-valuetext", "125% used");
  });

  it("exposes loading feedback as an atomic polite status", () => {
    render(<Spinner label="Loading transactions" />);

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Loading transactions");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveAttribute("aria-atomic", "true");
  });
});
