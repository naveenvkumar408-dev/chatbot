function getErrorDetails(error: unknown) {
  if (typeof error === "string") {
    return {
      code: "",
      message: error.toLowerCase(),
      rawMessage: error,
    };
  }

  if (typeof error !== "object" || error === null) {
    return { code: "", message: "", rawMessage: "" };
  }

  const value = error as Record<string, unknown>;
  const rawMessage = typeof value.message === "string" ? value.message : "";

  return {
    code: typeof value.code === "string" ? value.code.toUpperCase() : "",
    message: rawMessage.toLowerCase(),
    rawMessage,
  };
}

function isNetworkError(code: string, message: string): boolean {
  return (
    code.startsWith("NETWORK_") ||
    message.includes("unable to connect to the authentication server") ||
    message.includes("failed to fetch") ||
    message.includes("network") ||
    message.includes("timeout")
  );
}

export function getLoginErrorMessage(error: unknown): string {
  const { code, message, rawMessage } = getErrorDetails(error);

  if (isNetworkError(code, message)) {
    return rawMessage || "Unable to connect to the authentication server. Check your internet connection and try again.";
  }

  if (
    code === "USER_NOT_FOUND" ||
    code === "EMAIL_NOT_FOUND" ||
    message.includes("user not found") ||
    message.includes("email not found")
  ) {
    return "User not found. Create a new account.";
  }

  if (
    code === "INVALID_PASSWORD" ||
    code === "WRONG_PASSWORD" ||
    message.includes("incorrect password") ||
    message.includes("wrong password")
  ) {
    return "Please enter the correct password.";
  }

  if (
    code === "INVALID_EMAIL_OR_PASSWORD" ||
    code === "INVALID_CREDENTIALS" ||
    message.includes("invalid credentials") ||
    message.includes("invalid email or password")
  ) {
    return "Incorrect email or password. Please try again or create another account.";
  }

  if (
    code === "EMAIL_NOT_VERIFIED" ||
    code === "EMAIL_NOT_CONFIRMED" ||
    message.includes("email not verified") ||
    message.includes("email verification required")
  ) {
    return "Please verify your email address before logging in.";
  }

  if (
    code === "OVER_REQUEST_RATE_LIMIT" ||
    code === "TOO_MANY_REQUESTS" ||
    message.includes("too many requests") ||
    message.includes("rate limit")
  ) {
    return "Too many login attempts. Please wait a moment and try again.";
  }

  return "Unable to log in. Please try again.";
}

export function getSignupErrorMessage(error: unknown): string {
  const { code, message, rawMessage } = getErrorDetails(error);

  if (isNetworkError(code, message)) {
    return rawMessage || "Unable to connect to the authentication server. Check your internet connection and try again.";
  }

  if (
    code === "USER_ALREADY_EXISTS" ||
    code === "EMAIL_ALREADY_EXISTS" ||
    code === "EMAIL_EXISTS" ||
    message.includes("already exists") ||
    message.includes("already registered") ||
    message.includes("already in use")
  ) {
    return "An account with this email already exists. Please log in instead.";
  }

  if (
    code === "PASSWORD_TOO_SHORT" ||
    code === "WEAK_PASSWORD" ||
    message.includes("password too short") ||
    message.includes("at least 8 characters")
  ) {
    return "Password must be at least 8 characters long.";
  }

  if (
    code === "INVALID_EMAIL" ||
    code === "EMAIL_ADDRESS_INVALID" ||
    message.includes("invalid email")
  ) {
    return "Please enter a valid email address.";
  }

  if (
    code === "OVER_REQUEST_RATE_LIMIT" ||
    code === "TOO_MANY_REQUESTS" ||
    message.includes("too many requests") ||
    message.includes("rate limit")
  ) {
    return "Too many attempts. Please wait a moment and try again.";
  }

  return "Unable to create your account. Please try again.";
}

export function getOAuthErrorMessage(
  errorCode: string | null,
  errorDescription?: string | null,
): string {
  if (!errorCode) return "";

  const normalizedCode = errorCode.trim().toLowerCase();
  const normalizedDescription = errorDescription?.trim().toLowerCase() ?? "";

  switch (normalizedCode) {
    case "access_denied":
      return "Google sign-in was cancelled. Please try again.";
    case "account_not_linked":
      return "An account with this email already exists and could not be linked automatically. Please log in with your email and password.";
    case "email_not_verified":
      return "Please verify your email address before signing in with Google.";
    case "email_not_found":
    case "user_email_not_found":
      return "Google did not provide an email address for your account.";
    case "provider_not_found":
    case "oauth_provider_not_supported":
      return "Google sign-in is not configured on the authentication server.";
    case "signup_disabled":
      return "New account registration is currently disabled.";
    case "invalid_code":
    case "no_code":
    case "state_not_found":
    case "state_mismatch":
    case "invalid_callback_request":
    case "bad_oauth_callback":
    case "nonce_binding_missing":
    case "issuer_mismatch":
      return "Google sign-in verification expired or was invalid. Please try again.";
    case "oauth_session_missing":
    case "oauth_callback_failed":
    case "unable_to_get_user_info":
    case "unable_to_create_user":
    case "unable_to_create_session":
      return "Google sign-in could not be completed. Please try again.";
    case "account_exists":
      return "Account already exists. Please log in.";
    case "account_not_found":
      return "Account not found. Please create your account.";
    case "internal_server_error":
    case "unexpected_failure":
      return "Authentication service error. Please try again in a moment.";
    default:
      if (normalizedDescription.includes("access_denied") || normalizedDescription.includes("cancelled")) {
        return "Google sign-in was cancelled. Please try again.";
      }
      return "Unable to sign in with Google. Please try again.";
  }
}

export function getGoogleAuthErrorMessage(error: unknown): string {
  const { code, message, rawMessage } = getErrorDetails(error);

  if (isNetworkError(code, message)) {
    return rawMessage || "Unable to connect to the authentication server. Check your internet connection and try again.";
  }

  if (
    message.includes("popup blocked") ||
    message.includes("oauth popup was closed") ||
    message.includes("oauth popup timed out")
  ) {
    return rawMessage;
  }

  if (
    code === "PROVIDER_NOT_FOUND" ||
    code === "OAUTH_PROVIDER_NOT_SUPPORTED" ||
    message.includes("provider not found") ||
    message.includes("oauth provider not supported")
  ) {
    return "Google sign-in is not configured on the authentication server.";
  }

  if (
    code === "OVER_REQUEST_RATE_LIMIT" ||
    code === "TOO_MANY_REQUESTS" ||
    message.includes("too many requests")
  ) {
    return "Too many sign-in attempts. Please wait a moment and try again.";
  }

  if (code) {
    return getOAuthErrorMessage(code, rawMessage);
  }

  return "Unable to sign in with Google. Please try again.";
}
