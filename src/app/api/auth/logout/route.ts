import { NextResponse } from "next/server";
import { destroySession, isSameOriginRequest } from "@/lib/auth";

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
} as const;

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, error: "Forbidden request origin." },
      { status: 403, headers: NO_CACHE_HEADERS }
    );
  }

  await destroySession();

  return NextResponse.json(
    { ok: true },
    { status: 200, headers: NO_CACHE_HEADERS }
  );
}
