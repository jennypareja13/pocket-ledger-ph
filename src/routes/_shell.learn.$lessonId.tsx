import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, Panel } from "@/components/app/bits";
import { publishedLessons } from "@/content/learn/published";
import { APP_NAME } from "@/lib/config";

export const Route = createFileRoute("/_shell/learn/$lessonId")({
  head: () => ({
    meta: [
      { title: `Lesson — Learn & Share — ${APP_NAME}` },
      { name: "description", content: "A PocketVault Learning Center lesson." },
    ],
  }),
  component: LessonDetail,
});

export function LessonDetail() {
  const { lessonId } = Route.useParams();
  const lesson = publishedLessons.find((item) => item.id === lessonId);
  if (!lesson) {
    return (
      <>
        <PageHeader title="Lesson unavailable" />
        <Panel title="This lesson is not published">
          <p className="text-sm text-muted-foreground">
            This lesson is unavailable until it has completed the required review and publication
            checks.
          </p>
          <Link
            to="/learn"
            className="mt-3 inline-flex text-sm font-medium text-primary underline underline-offset-4"
          >
            Return to Learning Center
          </Link>
        </Panel>
      </>
    );
  }
  return (
    <>
      <PageHeader title={lesson.title} subtitle={lesson.subtitle} />
      <article className="prose prose-sm max-w-none whitespace-pre-wrap text-foreground">
        {lesson.content}
      </article>
      <p className="mt-6 text-sm font-medium text-muted-foreground">
        For learning only. Not financial advice.
      </p>
      <Link
        to="/learn"
        className="mt-5 inline-flex text-sm font-medium text-primary underline underline-offset-4"
      >
        Back to Learning Center
      </Link>
    </>
  );
}
