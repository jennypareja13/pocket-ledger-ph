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

    expect(screen.getByRole("status", { name: "Loading transactions" })).toHaveAttribute(
      "aria-live",
      "polite",
    );
  });
});
