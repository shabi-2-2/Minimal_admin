import "server-only";
import {
  appsScriptCheckInResponseSchema,
  appsScriptResponseSchema,
  type AppsScriptCheckInResponse,
  type AppsScriptDashboardSuccess,
} from "@/lib/google-sheets/types";

const REQUEST_TIMEOUT_MS = 15_000;
const DIAGNOSTIC_BODY_LIMIT = 300;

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

export interface UpstreamDiagnostics {
  status: number;
  contentType: string;
  finalUrl: string;
  bodyPreview?: string;
}

export class GoogleSheetsUpstreamError extends Error {
  readonly code: GoogleSheetsErrorCode;
  readonly diagnostics?: UpstreamDiagnostics;

  constructor(
    code: GoogleSheetsErrorCode,
    message: string,
    diagnostics?: UpstreamDiagnostics
  ) {
    super(message);
    this.name = "GoogleSheetsUpstreamError";
    this.code = code;
    this.diagnostics = diagnostics;
  }
}

function isDevelopmentMode(): boolean {
  return process.env.NODE_ENV === "development";
}

function sanitizeDiagnosticUrl(rawUrl: string): string {
  if (!rawUrl) {
    return "(unavailable)";
  }

  try {
    const parsed = new URL(rawUrl);
    return `${parsed.origin}${parsed.pathname}`;
  } catch {
    return "(invalid-url)";
  }
}

function buildBodyPreview(responseText: string): string | undefined {
  if (!isDevelopmentMode()) {
    return undefined;
  }

  const trimmed = responseText.trim();
  if (!trimmed) {
    return "(empty response body)";
  }

  return trimmed.slice(0, DIAGNOSTIC_BODY_LIMIT);
}

function buildDiagnostics(
  response: Response,
  bodyPreview?: string
): UpstreamDiagnostics {
  const diagnostics: UpstreamDiagnostics = {
    status: response.status,
    contentType: response.headers.get("content-type") ?? "(missing)",
    finalUrl: sanitizeDiagnosticUrl(response.url),
  };

  if (bodyPreview !== undefined) {
    diagnostics.bodyPreview = bodyPreview;
  }

  return diagnostics;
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

async function postAppsScriptJson(
  payload: Record<string, unknown>
): Promise<{ response: Response; rawJson: unknown }> {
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
        ...payload,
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

  const responseText = await response.text();

  if (!response.ok) {
    throw new GoogleSheetsUpstreamError(
      "UPSTREAM_HTTP_ERROR",
      `Google Apps Script returned HTTP ${response.status}.`,
      buildDiagnostics(response, buildBodyPreview(responseText))
    );
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(responseText);
  } catch {
    throw new GoogleSheetsUpstreamError(
      "MALFORMED_RESPONSE",
      "Google Apps Script returned malformed JSON.",
      buildDiagnostics(response, buildBodyPreview(responseText))
    );
  }

  return { response, rawJson };
}

/**
 * Sends a single authenticated POST request to the Google Apps Script Web App
 * to retrieve read-only spreadsheet data for Final List and Teacher_Attendance.
 */
export async function fetchDashboardSheetData(): Promise<AppsScriptDashboardSuccess> {
  const { response, rawJson } = await postAppsScriptJson({
    action: "dashboard_read",
  });

  const parsed = appsScriptResponseSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new GoogleSheetsUpstreamError(
      "INVALID_PAYLOAD",
      "Google Apps Script response did not match the expected schema.",
      buildDiagnostics(response)
    );
  }

  if (!parsed.data.success) {
    const upstreamCode = parsed.data.error.code;
    if (upstreamCode === "UNAUTHORIZED" || upstreamCode === "CONFIG_ERROR") {
      throw new GoogleSheetsUpstreamError(
        "UPSTREAM_REJECTED",
        "Google Apps Script rejected dashboard authorization.",
        buildDiagnostics(response)
      );
    }

    throw new GoogleSheetsUpstreamError(
      "UPSTREAM_REJECTED",
      parsed.data.error.message || "Google Apps Script returned an error.",
      buildDiagnostics(response)
    );
  }

  return parsed.data;
}

/**
 * Submits a QR check-in validation & update request to Google Apps Script.
 */
export async function submitCheckInToAppsScript(input: {
  name: string;
  urn: string;
}): Promise<AppsScriptCheckInResponse> {
  const { response, rawJson } = await postAppsScriptJson({
    action: "check_in",
    name: input.name,
    urn: input.urn,
  });

  const parsed = appsScriptCheckInResponseSchema.safeParse(rawJson);
  if (!parsed.success) {
    throw new GoogleSheetsUpstreamError(
      "INVALID_PAYLOAD",
      "Google Apps Script check-in response did not match the expected schema.",
      buildDiagnostics(response)
    );
  }

  if (!parsed.data.success) {
    const code = parsed.data.error.code;
    if (
      code === "UNAUTHORIZED" ||
      code === "CONFIG_ERROR" ||
      code === "INTERNAL_ERROR" ||
      code === "LOCK_TIMEOUT" ||
      code === "SPREADSHEET_NOT_FOUND"
    ) {
      throw new GoogleSheetsUpstreamError(
        "UPSTREAM_REJECTED",
        "Unable to process check-in with Google Apps Script.",
        buildDiagnostics(response)
      );
    }
  }

  return parsed.data;
}
