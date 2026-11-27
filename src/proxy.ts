import { NextResponse, type NextRequest, type ProxyConfig } from "next/server";

export function proxy(request: NextRequest) {
  void request;
  return NextResponse.next();
}

export const config: ProxyConfig = {
  matcher: ["/dashboard/:path*", "/login"],
};
