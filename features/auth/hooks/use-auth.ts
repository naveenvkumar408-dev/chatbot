"use client";

import { authClient } from "@/lib/auth/client";
import { clearProfileCache } from "@/features/profile/hooks/use-profile";
import type {
  AuthUser,
  LoginData,
  SignupData,
} from "../types/auth.types";

type AuthResult = {
  success: boolean;
  error: unknown;
};

function getErrorMessage(error: unknown): string {
  if (typeof error === "string") {
    return error;
  }

  if (error instanceof Error) {
    return error.message;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }

  return "Something went wrong. Please try again.";
}

function getErrorCode(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code.toUpperCase();
  }

  return "";
}

function normalizeAuthError(error: unknown): unknown {
  const code = getErrorCode(error);
  const message = getErrorMessage(error);
  const normalizedMessage = message.toLowerCase();

  if (
    code.startsWith("NETWORK_") ||
    normalizedMessage.includes("network") ||
    normalizedMessage.includes("dns") ||
    normalizedMessage.includes("fetch") ||
    normalizedMessage.includes("hostname") ||
    normalizedMessage.includes("failed to fetch") ||
    normalizedMessage.includes("timeout")
  ) {
    return {
      code: code || "NETWORK_ERROR",
      message:
        "Unable to connect to the authentication server. Check your internet connection and try again.",
    };
  }

  return error;
}

export function useAuth() {
  const { data: session, isPending } = authClient.useSession();

  const user: AuthUser | null = session?.user
    ? {
        id: session.user.id,
        name: session.user.name ?? "",
        email: session.user.email,
      }
    : null;

  async function login(input: LoginData): Promise<AuthResult> {
    try {
      const { error } = await authClient.signIn.email({
        email: input.email.trim(),
        password: input.password,
      });

      if (error) {
        return {
          success: false,
          error: normalizeAuthError(error),
        };
      }

      return {
        success: true,
        error: null,
      };
    } catch (error: unknown) {
      console.error("[Auth] Login failed:", error);

      return {
        success: false,
        error: normalizeAuthError(error),
      };
    }
  }

  async function signup(input: SignupData): Promise<AuthResult> {
    try {
      const { error } = await authClient.signUp.email({
        name: input.name.trim(),
        email: input.email.trim(),
        password: input.password,
      });

      if (error) {
        return {
          success: false,
          error: normalizeAuthError(error),
        };
      }

      return {
        success: true,
        error: null,
      };
    } catch (error: unknown) {
      console.error("[Auth] Signup failed:", error);

      return {
        success: false,
        error: normalizeAuthError(error),
      };
    }
  }

  async function loginWithGoogle(
    errorPath: "/login" | "/signup" = "/login",
  ): Promise<AuthResult> {
    try {
      const origin = window.location.origin;
      const callbackURL = new URL("/auth/callback", origin).href;
      const newUserCallbackURL = new URL(
        "/chat?view=settings&section=profile",
        origin,
      ).href;
      const errorCallbackURL = new URL(errorPath, origin).href;

      const { error } = await authClient.signIn.social({
        provider: "google",
        callbackURL,
        newUserCallbackURL,
        errorCallbackURL,
      });

      if (error) {
        return {
          success: false,
          error: normalizeAuthError(error),
        };
      }

      return {
        success: true,
        error: null,
      };
    } catch (error: unknown) {
      console.error("[Auth] Google sign-in failed:", error);

      return {
        success: false,
        error: normalizeAuthError(error),
      };
    }
  }

  async function logout(): Promise<void> {
    try {
      const { error } = await authClient.signOut();

      if (error) {
        throw new Error(getErrorMessage(error));
      }

      clearProfileCache();
    } catch (error: unknown) {
      console.error("[Auth] Logout failed:", error);
      const normalized = normalizeAuthError(error);
      throw new Error(getErrorMessage(normalized));
    }
  }

  return {
    user,
    isLoading: isPending,
    login,
    signup,
    loginWithGoogle,
    logout,
  };
}
