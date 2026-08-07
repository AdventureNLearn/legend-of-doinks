import { createFileRoute } from "@tanstack/react-router";
import { ClientOnly } from "@tanstack/react-router";
import { LegendOfDoinks } from "@/game/LegendOfDoinks";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <ClientOnly fallback={<BootScreen />}>
      <LegendOfDoinks />
    </ClientOnly>
  );
}

function BootScreen() {
  return (
    <div className="grid min-h-[100dvh] place-items-center bg-swamp-deep text-ui-text">
      <div className="text-center">
        <p className="text-lg font-bold text-accent">Legend of Doinks</p>
        <p className="mt-2 text-sm text-ui-muted">Loading Rtardia…</p>
        <p className="mt-6 text-xs text-gold">Do it Stink? | Do it Grip?</p>
      </div>
    </div>
  );
}
