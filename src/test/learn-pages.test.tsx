import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Community } from "@/routes/_shell.learn.community";
import { LearningCenter } from "@/routes/_shell.learn";
import { LessonDetail } from "@/routes/_shell.learn.$lessonId";

const routeState = vi.hoisted(() => ({ pathname: "/learn", lessonId: "unknown-id" }));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    ...options,
    useParams: () => ({ lessonId: routeState.lessonId }),
  }),
  Link: ({ to, children, className }: { to: string; children: ReactNode; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
  Outlet: () => <div data-testid="nested-route">Nested route content</div>,
  useLocation: ({ select }: { select: (location: { pathname: string }) => string }) =>
    select({ pathname: routeState.pathname }),
}));

describe("Learn & Share pages", () => {
  beforeEach(() => {
    routeState.pathname = "/learn";
    routeState.lessonId = "unknown-id";
  });

  it("renders the Learning Center index and its empty published state", () => {
    render(<LearningCenter />);

    expect(screen.getByRole("heading", { name: "Learn & Share" })).toBeInTheDocument();
    expect(screen.getByText("Lessons are being prepared")).toBeInTheDocument();
  });

  it("renders child routes through the parent outlet and shows Community as Coming soon", () => {
    routeState.pathname = "/learn/community";
    const parent = render(<LearningCenter />);
    expect(screen.getByTestId("nested-route")).toBeInTheDocument();
    expect(screen.queryByText("Lessons are being prepared")).not.toBeInTheDocument();
    parent.unmount();

    render(<Community />);
    expect(screen.getByText("Coming soon")).toBeInTheDocument();
    expect(screen.queryByText("Lessons are being prepared")).not.toBeInTheDocument();
  });

  it("shows the unavailable state for an unknown lesson id", () => {
    render(<LessonDetail />);

    expect(screen.getByRole("heading", { name: "Lesson unavailable" })).toBeInTheDocument();
    expect(screen.getByText("This lesson is not published")).toBeInTheDocument();
  });
});
