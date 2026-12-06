import { apiFetch } from "@/lib/api-client";

/**
 * Result of signing in with email and password. The server may ask for a second step: an email OTP
 * code for a newly invited account, or an authenticator (TOTP) code for an account with two-factor
 * authentication.
 */
export type SignInOutcome =
  | { kind: "signed-in" }
  | { kind: "otp-required" }
  | { kind: "totp-required" };

export async function signInWithEmail(input: {
  email: string;
  password: string;
}): Promise<SignInOutcome> {
  const result = await apiFetch<{
    requiresOtp?: boolean;
    token?: string;
    twoFactorRedirect?: boolean;
  } | null>("/auth/sign-in/email", {
    body: JSON.stringify(input),
    method: "POST",
  });
  if (result?.requiresOtp === true) return { kind: "otp-required" };
  if (result?.twoFactorRedirect === true) return { kind: "totp-required" };
  return { kind: "signed-in" };
}

export async function signInWithEmailOtp(input: {
  email: string;
  otp: string;
  password: string;
}): Promise<void> {
  await apiFetch("/auth/sign-in/email-otp", {
    body: JSON.stringify(input),
    method: "POST",
  });
}

export async function verifyTotpSignIn(code: string): Promise<void> {
  await apiFetch("/auth/two-factor/verify-totp/challenge", {
    body: JSON.stringify({ code }),
    method: "POST",
  });
}

export function signOut(): Promise<void> {
  return apiFetch("/auth/sign-out", { method: "POST" });
}

export function requestPasswordResetOtp(email: string): Promise<void> {
  return apiFetch("/auth/email-otp/request-password-reset", {
    body: JSON.stringify({ email }),
    method: "POST",
  });
}

export function resetPasswordWithOtp(input: {
  email: string;
  otp: string;
  password: string;
}): Promise<void> {
  return apiFetch("/auth/email-otp/reset-password", {
    body: JSON.stringify(input),
    method: "POST",
  });
}

/**
 * Changes the signed-in account's password. Sessions on other devices are ended and the current
 * session is renewed by the server.
 */
export function changePassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  return apiFetch("/auth/change-password", {
    body: JSON.stringify({ ...input, revokeOtherSessions: true }),
    method: "POST",
  });
}
