import { createFileRoute, Link, Outlet, useLocation } from "@tanstack/react-router";
import { BookOpen, Users } from "lucide-react";
import { PageHeader, Panel } from "@/components/app/bits";
import { publishedLessons } from "@/content/learn/published";
import { APP_NAME } from "@/lib/config";

export const Route = createFileRoute("/_shell/learn")({
  head: () => ({
    meta: [
      { title: `Learn & Share — ${APP_NAME}` },
      {
        name: "description",
        content: "Financial learning resources and community updates from PocketVault.",
      },
    ],
  }),
  component: LearningCenter,
});

export function LearningCenter() {
  const pathname = useLocation({ select: (location) => location.pathname });
  // /learn is the parent of /learn/community and /learn/$lessonId, so show child pages there.
  if (pathname.replace(/\/+$/, "") !== "/learn") return <Outlet />;

  return (
    <>
      <PageHeader
        title="Learn & Share"
        subtitle="Practical lessons and shared experiences to help you make informed money decisions."
      />
      <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl border border-border bg-card p-1">
        <div
          className="rounded-xl bg-primary px-3 py-3 text-center text-sm font-semibold text-primary-foreground"
          aria-current="page"
        >
          <BookOpen className="mx-auto mb-1 size-5" aria-hidden="true" />
          Learning Center
        </div>
        <Link
          to="/learn/community"
          className="rounded-xl px-3 py-3 text-center text-sm font-medium text-muted-foreground hover:bg-muted"
        >
          <Users className="mx-auto mb-1 size-5" aria-hidden="true" />
          Community
        </Link>
      </div>
      {publishedLessons.length === 0 ? (
        <Panel title="Lessons are being prepared">
          <p className="text-sm text-muted-foreground">
            The Learning Center lessons are drafts awaiting adviser review and the required checks.
            They will appear here after approval and verification. No lesson is published yet.
          </p>
        </Panel>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {publishedLessons.map((lesson) => (
            <Link
              key={lesson.id}
              to="/learn/$lessonId"
              params={{ lessonId: lesson.id }}
              className="rounded-2xl border border-border bg-card p-4 hover:border-primary/40"
            >
              <p className="font-semibold text-foreground">{lesson.title}</p>
              {lesson.subtitle && (
                <p className="mt-1 text-sm text-muted-foreground">{lesson.subtitle}</p>
              )}
              <p className="mt-3 text-xs font-medium text-primary">Read lesson</p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
