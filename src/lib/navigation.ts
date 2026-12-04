export type NavigationItem =
  | {
      kind: "route";
      to: "/" | "/budgets" | "/bnpl" | "/analysis";
      label: "Home" | "Budgets" | "BNPL" | "Analysis";
      icon: "home" | "budgets" | "bnpl" | "analysis";
    }
  | {
      kind: "more";
      label: "More";
      icon: "more";
      placement: "sidebar" | "bottom";
    };

export function getNavItems({
  bnplEnabled,
  isDesktop,
}: {
  bnplEnabled: boolean;
  isDesktop: boolean;
}): NavigationItem[] {
  return [
    { kind: "route", to: "/", label: "Home", icon: "home" },
    { kind: "route", to: "/budgets", label: "Budgets", icon: "budgets" },
    ...(bnplEnabled ? [{ kind: "route", to: "/bnpl", label: "BNPL", icon: "bnpl" } as const] : []),
    { kind: "route", to: "/analysis", label: "Analysis", icon: "analysis" },
    { kind: "more", label: "More", icon: "more", placement: isDesktop ? "sidebar" : "bottom" },
  ];
}

export function isActiveNavItem(to: string, pathname: string): boolean {
  if (to === "/") return pathname === "/";
  return pathname === to || pathname.startsWith(`${to}/`);
}
