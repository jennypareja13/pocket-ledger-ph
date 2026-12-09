import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, MessageCircle, Users } from "lucide-react";
import { PageHeader, Panel } from "@/components/app/bits";
import { APP_NAME } from "@/lib/config";

export const Route = createFileRoute("/_shell/learn/community")({
  head: () => ({
    meta: [
      { title: `Community — Learn & Share — ${APP_NAME}` },
      { name: "description", content: "The PocketVault community space is coming soon." },
    ],
  }),
  component: Community,
});

export function Community() {
  return (
    <>
      <PageHeader
        title="Community"
        subtitle="A space for people to share what they have experienced."
      />
      <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl border border-border bg-card p-1">
        <Link
          to="/learn"
          className="rounded-xl px-3 py-3 text-center text-sm font-medium text-muted-foreground hover:bg-muted"
        >
          <Users className="mx-auto mb-1 size-5" aria-hidden="true" />
          Learning Center
        </Link>
        <div
          className="rounded-xl bg-primary px-3 py-3 text-center text-sm font-semibold text-primary-foreground"
          aria-current="page"
        >
          <MessageCircle className="mx-auto mb-1 size-5" aria-hidden="true" />
          Community
        </div>
      </div>
      <Panel title="Coming soon">
        <p className="text-sm text-muted-foreground">
          The Community feed is planned as a place to share experiences and learn from others. It is
          not open yet. Posting, comments, reactions and member profiles are not available in Stage
          1.
        </p>
      </Panel>
      <Link
        to="/learn"
        className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-primary underline underline-offset-4"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> Back to Learning Center
      </Link>
    </>
  );
}
