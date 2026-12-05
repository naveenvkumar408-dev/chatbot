import { auth } from "@/lib/auth/server";
import { NextResponse, type NextRequest } from "next/server";

const authMiddleware = auth.middleware({
  loginUrl: "/login",
});

export default async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // Let Neon Auth's iframe popup flow read neon_auth_session_verifier in the browser
  // and postMessage it back to window.opener before token exchange.
  if (pathname === "/auth/callback" && searchParams.has("neon_popup")) {
    return NextResponse.next();
  }

  const response = await authMiddleware(request);

  // If verifier exchange fails and authMiddleware redirects to /login with the
  // stale verifier query param, swap it for a clean OAuth error code.
  const location = response.headers.get("location");
  if (location) {
    const redirectUrl = new URL(location, request.url);
    if (
      redirectUrl.origin === request.nextUrl.origin &&
      redirectUrl.pathname === "/login" &&
      redirectUrl.searchParams.has("neon_auth_session_verifier")
    ) {
      redirectUrl.searchParams.delete("neon_auth_session_verifier");
      if (!redirectUrl.searchParams.has("error")) {
        redirectUrl.searchParams.set("error", "oauth_session_missing");
      }

      const cleanRedirect = NextResponse.redirect(redirectUrl);
      for (const cookie of response.headers.getSetCookie()) {
        cleanRedirect.headers.append("Set-Cookie", cookie);
      }
      return cleanRedirect;
    }
  }

  return response;
}

export const config = {
  matcher: ["/chat/:path*", "/profile/:path*", "/auth/callback"],
};
