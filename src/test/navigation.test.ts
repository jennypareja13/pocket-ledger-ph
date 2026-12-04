import { describe, expect, it } from "vitest";
import { getNavItems, isActiveNavItem } from "@/lib/navigation";

describe("getNavItems", () => {
  it("orders the desktop sidebar with BNPL before Analysis and More last", () => {
    expect(getNavItems({ bnplEnabled: true, isDesktop: true })).toEqual([
      { kind: "route", to: "/", label: "Home", icon: "home" },
      { kind: "route", to: "/budgets", label: "Budgets", icon: "budgets" },
      { kind: "route", to: "/bnpl", label: "BNPL", icon: "bnpl" },
      { kind: "route", to: "/analysis", label: "Analysis", icon: "analysis" },
      { kind: "more", label: "More", icon: "more", placement: "sidebar" },
    ]);
  });

  it("places BNPL in the center of the five mobile items", () => {
    const items = getNavItems({ bnplEnabled: true, isDesktop: false });
    expect(items.map((item) => item.label)).toEqual([
      "Home",
      "Budgets",
      "BNPL",
      "Analysis",
      "More",
    ]);
  });

  it("hides BNPL when tracking is disabled", () => {
    const mobileItems = getNavItems({ bnplEnabled: false, isDesktop: false });
    const desktopItems = getNavItems({ bnplEnabled: false, isDesktop: true });
    expect(mobileItems.map((item) => item.label)).toEqual(["Home", "Budgets", "Analysis", "More"]);
    expect(desktopItems.map((item) => item.label)).toEqual(["Home", "Budgets", "Analysis", "More"]);
  });
});

describe("isActiveNavItem", () => {
  it("activates Home only on the root path", () => {
    expect(isActiveNavItem("/", "/")).toBe(true);
    expect(isActiveNavItem("/", "/transactions")).toBe(false);
  });

  it("activates Budgets on its own route and nested pages, but not similarly prefixed routes", () => {
    expect(isActiveNavItem("/budgets", "/budgets")).toBe(true);
    expect(isActiveNavItem("/budgets", "/budgets/categories")).toBe(true);
    expect(isActiveNavItem("/budgets", "/budget-settings")).toBe(false);
    expect(isActiveNavItem("/budgets", "/bnpl")).toBe(false);
    expect(isActiveNavItem("/budgets", "/loans")).toBe(false);
  });

  it("activates BNPL on its own route and nested pages, but not other routes", () => {
    expect(isActiveNavItem("/bnpl", "/bnpl")).toBe(true);
    expect(isActiveNavItem("/bnpl", "/bnpl/details")).toBe(true);
    expect(isActiveNavItem("/bnpl", "/budgets")).toBe(false);
  });

  it("activates Help from the More menu, including nested Help pages", () => {
    expect(isActiveNavItem("/help", "/help")).toBe(true);
    expect(isActiveNavItem("/help", "/help/privacy")).toBe(true);
    expect(isActiveNavItem("/help", "/settings")).toBe(false);
  });
});
