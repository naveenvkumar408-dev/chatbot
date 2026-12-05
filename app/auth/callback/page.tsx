import { Suspense } from "react";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth/server";
import { sql } from "@/lib/db";
import { LoadingSpinner } from "@/components/shared/loading-spinner";
import { OAuthCallbackHandler } from "@/features/auth/components/oauth-callback-handler";

type SearchParamValue = string | string[] | undefined;

type AuthCallbackPageProps = {
  searchParams: Promise<{
    error?: SearchParamValue;
    error_description?: SearchParamValue;
    neon_popup?: SearchParamValue;
    neon_auth_session_verifier?: SearchParamValue;
  }>;
};

function firstParam(value: SearchParamValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

async function AuthCallbackContent({
  searchParams,
}: AuthCallbackPageProps) {
  const params = await searchParams;
  const isPopup = Boolean(firstParam(params.neon_popup));

  if (isPopup) {
    return <OAuthCallbackHandler mode="popup" />;
  }

  const errorCode = firstParam(params.error);
  if (errorCode) {
    const loginParams = new URLSearchParams({ error: errorCode });
    const errorDescription = firstParam(params.error_description);
    if (errorDescription) {
      loginParams.set("error_description", errorDescription);
    }
    redirect(`/login?${loginParams.toString()}`);
  }

  const { data: session, error } = await auth.getSession();

  if (error || !session?.session || !session?.user) {
    const verifier = firstParam(params.neon_auth_session_verifier);
    if (verifier) {
      return <OAuthCallbackHandler mode="verify" />;
    }

    redirect("/login?error=oauth_session_missing");
  }

  let destination = "/chat";

  try {
    const existingProfiles = await sql`
      SELECT id
      FROM public.profiles
      WHERE user_id = ${session.user.id}::uuid
      LIMIT 1
    `;

    if (existingProfiles.length === 0) {
      await sql`
        INSERT INTO public.profiles (user_id)
        VALUES (${session.user.id}::uuid)
        ON CONFLICT (user_id) DO NOTHING
      `;
      destination = "/chat?view=settings&section=profile";
    }
  } catch (dbError) {
    console.error("[Auth] Failed to resolve user profile on OAuth callback:", dbError);
  }

  redirect(destination);
}

export default function AuthCallbackPage({
  searchParams,
}: AuthCallbackPageProps) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center px-6">
          <LoadingSpinner text="Completing Google sign-in..." />
        </main>
      }
    >
      <AuthCallbackContent searchParams={searchParams} />
    </Suspense>
  );
}
