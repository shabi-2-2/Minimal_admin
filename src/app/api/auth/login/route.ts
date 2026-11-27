import { NextResponse } from "next/server";
import { AuthConfigurationError, verifyAdminCredentials } from "@/lib/admin-users";
import { createSession, isSameOriginRequest } from "@/lib/auth";
import {
  checkLoginThrottle,
  clearFailedLoginAttempts,
  getClientIpFromHeaders,
  recordFailedLoginAttempt,
} from "@/lib/login-rate-limit";
import { loginCredentialsSchema } from "@/lib/validators";

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
} as const;

function authResponse(
  body: Record<string, unknown>,
  status: number,
  extraHeaders?: Record<string, string>
) {
  return NextResponse.json(body, {
    status,
    headers: {
      ...NO_CACHE_HEADERS,
      ...extraHeaders,
    },
  });
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return authResponse({ ok: false, error: "Forbidden request origin." }, 403);
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return authResponse({ ok: false, error: "Invalid request payload." }, 400);
  }

  const parsed = loginCredentialsSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? "Invalid login input.";
    return authResponse({ ok: false, error: firstIssue }, 400);
  }

  const { username, password } = parsed.data;
  const clientIp = getClientIpFromHeaders(request.headers);

  const throttle = checkLoginThrottle(clientIp, username);
  if (!throttle.allowed) {
    return authResponse(
      {
        ok: false,
        error: "Too many failed login attempts. Please try again later.",
      },
      429,
      { "Retry-After": String(throttle.retryAfterSeconds) }
    );
  }

  try {
    const admin = await verifyAdminCredentials(username, password);
    if (!admin) {
      recordFailedLoginAttempt(clientIp, username);
      return authResponse(
        { ok: false, error: "Invalid username or password." },
        401
      );
    }

    clearFailedLoginAttempts(clientIp, username);
    await createSession(admin);

    return authResponse(
      {
        ok: true,
        user: {
          username: admin.username,
        },
      },
      200
    );
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      console.error("[auth/login] Configuration error:", error.message);
      return authResponse(
        { ok: false, error: "Authentication service is not configured." },
        500
      );
    }

    console.error("[auth/login] Unexpected authentication failure.");
    return authResponse(
      { ok: false, error: "Unable to process sign-in request." },
      500
    );
  }
}
