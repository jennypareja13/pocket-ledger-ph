import { createFileRoute } from "@tanstack/react-router";
import { BnplPage } from "@/components/app/BnplPage";
import { APP_NAME } from "@/lib/config";

export const Route = createFileRoute("/_shell/bnpl")({
  head: () => ({
    meta: [
      { title: `Buy now, pay later — ${APP_NAME}` },
      {
        name: "description",
        content: "Track BNPL plans, monthly installments and what you still owe.",
      },
      { property: "og:title", content: `Buy now, pay later — ${APP_NAME}` },
      {
        property: "og:description",
        content: "Track BNPL plans, monthly installments and what you still owe.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BnplPage,
});
