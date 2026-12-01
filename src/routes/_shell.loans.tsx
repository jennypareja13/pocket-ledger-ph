import { createFileRoute, Navigate } from "@tanstack/react-router";

export const Route = createFileRoute("/_shell/loans")({
  component: LegacyLoansRedirect,
});

function LegacyLoansRedirect() {
  return <Navigate to="/" replace />;
}
