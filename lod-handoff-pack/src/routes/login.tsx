import { createFileRoute, Link } from "@tanstack/react-router";
import { GROK_PROVIDERS, authEnabled, signIn } from "@/lib/auth/client";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  return (
    <main className="grid min-h-[100dvh] place-items-center bg-swamp-deep p-6">
      <div className="w-full max-w-sm space-y-4 rounded-xl border border-ui-border bg-ui-panel p-6 shadow-xl">
        <div className="space-y-1 text-center">
          <h1 className="font-display text-xl font-bold text-accent">Sign in</h1>
          <p className="text-sm text-ui-muted">Enter Rtardia as yourself</p>
        </div>
        {authEnabled ? (
          <div className="space-y-2">
            {GROK_PROVIDERS.map((p) => (
              <button
                key={p.providerId}
                type="button"
                onClick={() => signIn(p.providerId, { callbackURL: "/" })}
                className="w-full rounded-lg border border-ui-border bg-swamp-mid px-4 py-2.5 text-sm font-medium text-ui-text transition hover:border-moss hover:bg-swamp-fog"
              >
                Continue with {p.label}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-center text-sm text-ui-muted">Sign-in is disabled.</p>
        )}
        <Link
          to="/"
          className="block text-center text-sm text-moss-bright underline-offset-2 hover:underline"
        >
          Back to the swamp
        </Link>
        <p className="pt-2 text-center text-xs tracking-wide text-ui-muted">
          Do it Stink? | Do it Grip?
        </p>
      </div>
    </main>
  );
}
