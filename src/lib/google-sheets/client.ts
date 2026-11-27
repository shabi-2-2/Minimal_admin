import "server-only";
import {
  appsScriptResponseSchema,
  type AppsScriptDashboardSuccess,
} from "@/lib/google-sheets/types";

const REQUEST_TIMEOUT_MS = 15_000;

export class GoogleSheetsConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleSheetsConfigError";
  }
}

export type GoogleSheetsErrorCode =
  | "UPSTREAM_TIMEOUT"
  | "UPSTREAM_UNREACHABLE"
  | "UPSTREAM_HTTP_ERROR"
  | "MALFORMED_RESPONSE"
  | "INVALID_PAYLOAD"
  | "UPSTREAM_REJECTED";

export class GoogleSheetsUpstreamError extends Error {
  readonly code: GoogleSheetsErrorCode;

  constructor(code: GoogleSheetsErrorCode, message: string) {
    super(message);
    this.name = "GoogleSheetsUpstreamError";
    this.code = code;
  }
}

function getAppsScriptConfig(): { url: string; secret: string } {
  const rawUrl = process.env.GOOGLE_APPS_SCRIPT_URL?.trim();
  const secret = process.env.GOOGLE_APPS_SCRIPT_SECRET?.trim();

  if (!rawUrl) {
    throw new GoogleSheetsConfigError(
      "Missing required environment variable: GOOGLE_APPS_SCRIPT_URL."
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    throw new GoogleSheetsConfigError(
      "GOOGLE_APPS_SCRIPT_URL must be a valid URL."
    );
  }

  const isAllowedProtocol =
    parsedUrl.protocol === "https:" ||
    (parsedUrl.protocol === "http:" &&
      (parsedUrl.hostname === "localhost" || parsedUrl.hostname === "127.0.0.1"));

  if (!isAllowedProtocol) {
    throw new GoogleSheetsConfigError(
      "GOOGLE_APPS_SCRIPT_URL must use HTTPS."
    );
  }

  if (!secret) {
    throw new GoogleSheetsConfigError(
      "Missing required environment variable: GOOGLE_APPS_SCRIPT_SECRET."
    );
  }

  return {
    url: parsedUrl.toString(),
    secret,
  };
}

/**
 * Sends a single authenticated POST request to the Google Apps Script Web App
 * to retrieve read-only spreadsheet data for Final List, Teacher_Attendance, and Event_Checkins.
 */
export async function fetchDashboardSheetData(): Promise<AppsScriptDashboardSuccess> {
  const { url, secret } = getAppsScriptConfig();

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        action: "dashboard_read",
        secret,
      }),
      cache: "no-store",
      redirect: "follow",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new GoogleSheetsUpstreamError(
        "UPSTREAM_TIMEOUT",
        "Google Apps Script request timed out."
      );
    }

    throw new GoogleSheetsUpstreamError(
      "UPSTREAM_UNREACHABLE",
      "Unable to reach Google Apps Script backend."
    );
  }

  if (!response.ok) {
    throw new GoogleSheetsUpstreamError(
      "UPSTREAM_HTTP_ERROR",
      `Google Apps Script returned HTTP ${response.status}.`
    );
  }

  let rawJson: unknown;
  try {
    rawJson = await response.json();
  } catch {
    throw new GoogleSheetsUpstreamError(
      "MALFORMED_RESPONSE",
      "Google Apps Script returned malformed JSON."
    );
  }

  const parsed = appsScriptResponseSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new GoogleSheetsUpstreamError(
      "INVALID_PAYLOAD",
      "Google Apps Script response did not match the expected schema."
    );
  }

  if (!parsed.data.success) {
    const upstreamCode = parsed.data.error.code;
    if (upstreamCode === "UNAUTHORIZED" || upstreamCode === "CONFIG_ERROR") {
      throw new GoogleSheetsUpstreamError(
        "UPSTREAM_REJECTED",
        "Google Apps Script rejected dashboard authorization."
      );
    }

    throw new GoogleSheetsUpstreamError(
      "UPSTREAM_REJECTED",
      parsed.data.error.message || "Google Apps Script returned an error."
    );
  }

  return parsed.data;
}
