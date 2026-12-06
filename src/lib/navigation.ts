export type NavigationItem =
  | {
      kind: "route";
      to: "/" | "/budgets" | "/bnpl" | "/analysis" | "/learn";
      label: "Home" | "Budgets" | "BNPL" | "Analysis" | "Learn & Share";
      icon: "home" | "budgets" | "bnpl" | "analysis" | "learn";
    }
  | {
      kind: "more";
      label: "More";
      icon: "more";
      placement: "sidebar";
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
    { kind: "route", to: "/learn", label: "Learn & Share", icon: "learn" },
    ...(isDesktop
      ? [{ kind: "more", label: "More", icon: "more", placement: "sidebar" } as const]
      : []),
  ];
}

export function isActiveNavItem(to: string, pathname: string): boolean {
  if (to === "/") return pathname === "/";
  return pathname === to || pathname.startsWith(`${to}/`);
}
