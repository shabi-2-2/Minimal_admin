import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import {
  AuthConfigurationError,
  findConfiguredAdminByUsername,
  validateAuthConfiguration,
  type PublicAdminUser,
} from "@/lib/admin-users";

export const SESSION_COOKIE_NAME = "eclipse_admin_session";
export const SESSION_DURATION_SECONDS = 8 * 60 * 60; // 8 hours

export interface AuthSession {
  userId: string;
  username: string;
  expiresAt: number;
}

function getSessionSecretKey(): Uint8Array {
  validateAuthConfiguration();
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new AuthConfigurationError(
      "SESSION_SECRET must be configured and at least 32 characters long."
    );
  }
  return new TextEncoder().encode(secret);
}

function getSessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

/**
 * Signs a session token and stores it in an HTTP-only cookie.
 */
export async function createSession(admin: PublicAdminUser): Promise<void> {
  const secretKey = getSessionSecretKey();
  const nowSeconds = Math.floor(Date.now() / 1000);
  const expiresAt = nowSeconds + SESSION_DURATION_SECONDS;

  const token = await new SignJWT({ username: admin.username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(admin.id)
    .setIssuedAt(nowSeconds)
    .setExpirationTime(expiresAt)
    .sign(secretKey);

  const cookieStore = await cookies();
  cookieStore.set(
    SESSION_COOKIE_NAME,
    token,
    getSessionCookieOptions(SESSION_DURATION_SECONDS)
  );
}

/**
 * Verifies a JWT session token signature, expiry, and configured administrator identity.
 * Returns null if the token is missing, malformed, expired, or does not match a configured admin.
 */
export async function verifySessionToken(
  token: string | undefined
): Promise<AuthSession | null> {
  if (!token) {
    return null;
  }

  const secretKey = getSessionSecretKey();

  try {
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ["HS256"],
    });

    const username =
      typeof payload.username === "string" ? payload.username.trim() : "";
    const subject = typeof payload.sub === "string" ? payload.sub.trim() : "";
    const exp = typeof payload.exp === "number" ? payload.exp : 0;

    if (!username || !subject || !exp) {
      return null;
    }

    const configuredAdmin = findConfiguredAdminByUsername(username);
    if (!configuredAdmin || configuredAdmin.id !== subject) {
      return null;
    }

    return {
      userId: configuredAdmin.id,
      username: configuredAdmin.username,
      expiresAt: exp,
    };
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      throw error;
    }
    return null;
  }
}

/**
 * Reads and verifies the current request session cookie.
 */
export async function getSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  return verifySessionToken(token);
}

/**
 * Destroys the session cookie. Safe to call even if no cookie is present.
 */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    ...getSessionCookieOptions(0),
    expires: new Date(0),
  });
}

/**
 * Enforces an authenticated administrator session in Server Components and layouts.
 * Redirects unauthenticated visitors to /login.
 */
export async function requireAdmin(): Promise<AuthSession> {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  return session;
}

/**
 * Validates same-origin headers for state-changing authentication requests.
 */
export function isSameOriginRequest(request: Request): boolean {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return false;
  }

  const expectedHost = (
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    ""
  ).trim();

  if (!expectedHost) {
    return false;
  }

  const origin = request.headers.get("origin");
  if (origin !== null) {
    try {
      const originUrl = new URL(origin);
      return originUrl.host === expectedHost;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer !== null) {
    try {
      const refererUrl = new URL(referer);
      return refererUrl.host === expectedHost;
    } catch {
      return false;
    }
  }

  return true;
}
