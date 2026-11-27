import { NextResponse, type NextRequest, type ProxyConfig } from "next/server";
import { AuthConfigurationError } from "@/lib/admin-users";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

function buildRedirectResponse(request: NextRequest, pathname: string) {
  const targetUrl = new URL(pathname, request.url);
  return NextResponse.redirect(targetUrl);
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  const isDashboardRoute =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const isLoginRoute = pathname === "/login";

  if (!isDashboardRoute && !isLoginRoute) {
    return NextResponse.next();
  }

  if (!token) {
    if (isDashboardRoute) {
      return buildRedirectResponse(request, "/login");
    }
    return NextResponse.next();
  }

  try {
    const session = await verifySessionToken(token);

    if (isDashboardRoute) {
      if (!session) {
        const response = buildRedirectResponse(request, "/login");
        response.cookies.delete(SESSION_COOKIE_NAME);
        return response;
      }
      return NextResponse.next();
    }

    if (isLoginRoute && session) {
      return buildRedirectResponse(request, "/dashboard");
    }

    if (isLoginRoute && !session) {
      const response = NextResponse.next();
      response.cookies.delete(SESSION_COOKIE_NAME);
      return response;
    }

    return NextResponse.next();
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      console.error("[proxy] Configuration error:", error.message);
      return NextResponse.json(
        { ok: false, error: "Server authentication configuration error." },
        {
          status: 500,
          headers: {
            "Cache-Control": "no-store, no-cache, must-revalidate, private",
          },
        }
      );
    }

    if (isDashboardRoute) {
      return buildRedirectResponse(request, "/login");
    }
    return NextResponse.next();
  }
}

export const config: ProxyConfig = {
  matcher: ["/dashboard", "/dashboard/:path*", "/login"],
};
