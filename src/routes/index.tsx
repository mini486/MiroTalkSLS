import { createFileRoute } from "@tanstack/react-router";
import { LandingPage } from "@/components/landing/landing-page";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MiroTalkSLS · Direct browser meetings" },
      {
        name: "description",
        content: "An SLS browser meeting interface with configurable rendezvous adapters and clear signaling status.",
      },
      { property: "og:title", content: "MiroTalkSLS · Direct browser meetings" },
      {
        property: "og:description",
        content: "Meet with SLS, modular signaling settings, and local device previews.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return <LandingPage />;
}