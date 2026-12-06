"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth/client";
import { LoadingSpinner } from "@/components/shared/loading-spinner";

interface OAuthCallbackHandlerProps {
  mode: "popup" | "verify";
}

export function OAuthCallbackHandler({ mode }: OAuthCallbackHandlerProps) {
  const [popupNotice, setPopupNotice] = useState(false);

  useEffect(() => {
    if (mode === "popup") {
      // authClient initialization runs Neon Auth's popup postMessage & close logic.
      const timer = window.setTimeout(() => {
        setPopupNotice(true);
      }, 1500);

      return () => {
        window.clearTimeout(timer);
      };
    }

    let cancelled = false;

    async function completeVerification() {
      try {
        const result = await authClient.getSession();

        if (cancelled) return;

        if (!result.error && result.data?.session && result.data?.user) {
          window.location.replace("/auth/callback");
          return;
        }

        window.location.replace("/login?error=oauth_session_missing");
      } catch (error) {
        console.error("[Auth] OAuth callback verification failed:", error);
        if (!cancelled) {
          window.location.replace("/login?error=oauth_session_missing");
        }
      }
    }

    void completeVerification();

    return () => {
      cancelled = true;
    };
  }, [mode]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      <LoadingSpinner text="Completing Google sign-in..." />
      {popupNotice && (
        <p className="text-xs text-muted-foreground">
          You can close this window if it does not close automatically.
        </p>
      )}
    </main>
  );
}
