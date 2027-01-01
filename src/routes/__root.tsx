import { createRootRoute, Outlet } from "@tanstack/react-router";
import { LanguageProvider } from "@/lib/language";

export const Route = createRootRoute({
  component: RootComponent,
});

function RootComponent() {
  return <LanguageProvider><Outlet /></LanguageProvider>;
}
