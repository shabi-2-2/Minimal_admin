import "server-only";
import { NextResponse } from "next/server";
import { AuthConfigurationError } from "@/lib/admin-users";
import { getSession } from "@/lib/auth";
import {
  fetchDashboardSheetData,
  GoogleSheetsConfigError,
  GoogleSheetsUpstreamError,
} from "@/lib/google-sheets/client";
import type { AppsScriptDashboardSuccess } from "@/lib/google-sheets/types";

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
} as const;

function jsonNoStore(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, {
    status,
    headers: NO_CACHE_HEADERS,
  });
}

export async function handleProtectedSheetsGet<T>(
  routeLabel: string,
  selectData: (payload: AppsScriptDashboardSuccess) => T
) {
  try {
    const session = await getSession();
    if (!session) {
      return jsonNoStore({ ok: false, error: "Unauthorized." }, 401);
    }

    const rawPayload = await fetchDashboardSheetData();
    const data = selectData(rawPayload);

    return jsonNoStore({ ok: true, data }, 200);
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      console.error(`[${routeLabel}] Auth config error:`, error.message);
      return jsonNoStore(
        { ok: false, error: "Authentication service is not configured." },
        500
      );
    }

    if (error instanceof GoogleSheetsConfigError) {
      console.error(`[${routeLabel}] Sheets config error:`, error.message);
      return jsonNoStore(
        {
          ok: false,
          error: "Google Sheets integration is not configured on the server.",
        },
        503
      );
    }

    if (error instanceof GoogleSheetsUpstreamError) {
      console.error(`[${routeLabel}] Upstream error (${error.code}):`, {
        message: error.message,
        ...(error.diagnostics ? { diagnostics: error.diagnostics } : {}),
      });

      const status = error.code === "UPSTREAM_TIMEOUT" ? 504 : 502;
      const includeDevDiagnostics =
        process.env.NODE_ENV === "development" && error.diagnostics;

      return jsonNoStore(
        {
          ok: false,
          error: error.message,
          ...(includeDevDiagnostics ? { diagnostics: error.diagnostics } : {}),
        },
        status
      );
    }

    console.error(`[${routeLabel}] Unexpected error while loading sheets data.`);
    return jsonNoStore(
      { ok: false, error: "Failed to load spreadsheet data." },
      500
    );
  }
}
