import { describe, expect, it } from "vitest";
import { getNavItems, isActiveNavItem } from "@/lib/navigation";

describe("getNavItems", () => {
  it("places Learn & Share before More in the desktop sidebar", () => {
    expect(getNavItems({ bnplEnabled: true, isDesktop: true }).map((item) => item.label)).toEqual([
      "Home",
      "Budgets",
      "BNPL",
      "Analysis",
      "Learn & Share",
      "More",
    ]);
  });

  it("uses Learn & Share as the final mobile destination when BNPL is enabled", () => {
    expect(getNavItems({ bnplEnabled: true, isDesktop: false }).map((item) => item.label)).toEqual([
      "Home",
      "Budgets",
      "BNPL",
      "Analysis",
      "Learn & Share",
    ]);
  });

  it("keeps Learn & Share in mobile navigation when BNPL is disabled", () => {
    expect(getNavItems({ bnplEnabled: false, isDesktop: false }).map((item) => item.label)).toEqual([
      "Home",
      "Budgets",
      "Analysis",
      "Learn & Share",
    ]);
  });

  it("keeps More in the desktop sidebar when BNPL is disabled", () => {
    expect(getNavItems({ bnplEnabled: false, isDesktop: true }).map((item) => item.label)).toEqual([
      "Home",
      "Budgets",
      "Analysis",
      "Learn & Share",
      "More",
    ]);
  });
});

describe("isActiveNavItem", () => {
  it("activates Home only on the root path", () => {
    expect(isActiveNavItem("/", "/")).toBe(true);
    expect(isActiveNavItem("/", "/transactions")).toBe(false);
  });

  it("activates nested pages for their parent navigation item", () => {
    expect(isActiveNavItem("/budgets", "/budgets/categories")).toBe(true);
    expect(isActiveNavItem("/bnpl", "/bnpl/details")).toBe(true);
    expect(isActiveNavItem("/learn", "/learn/community")).toBe(true);
    expect(isActiveNavItem("/budgets", "/budget-settings")).toBe(false);
    expect(isActiveNavItem("/learn", "/help")).toBe(false);
  });
});
