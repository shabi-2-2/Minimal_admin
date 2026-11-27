import { NextResponse } from "next/server";
import { AuthConfigurationError } from "@/lib/admin-users";
import { getSession, isSameOriginRequest } from "@/lib/auth";
import { handleProtectedSheetsGet } from "@/lib/google-sheets/api-handler";
import {
  GoogleSheetsConfigError,
  GoogleSheetsUpstreamError,
  submitCheckInToAppsScript,
} from "@/lib/google-sheets/client";
import {
  buildCheckInsResponse,
  formatDisplayTimestamp,
} from "@/lib/google-sheets/transformers";
import type { CheckInApiResponse } from "@/lib/google-sheets/types";
import { qrCheckInPayloadSchema } from "@/lib/validators";

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
} as const;

function checkInResponse(body: CheckInApiResponse, status: number) {
  return NextResponse.json(body, {
    status,
    headers: NO_CACHE_HEADERS,
  });
}

export async function GET() {
  return handleProtectedSheetsGet("api/check-ins", buildCheckInsResponse);
}

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { ok: false, code: "UPSTREAM_ERROR", message: "Forbidden request origin." },
      { status: 403, headers: NO_CACHE_HEADERS }
    );
  }

  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        { ok: false, code: "UPSTREAM_ERROR", message: "Unauthorized." },
        { status: 401, headers: NO_CACHE_HEADERS }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return checkInResponse(
        {
          ok: false,
          code: "INVALID_QR_PAYLOAD",
          message: "Invalid request payload. Expected JSON with name and URN.",
        },
        400
      );
    }

    const validated = qrCheckInPayloadSchema.safeParse(rawBody);
    if (!validated.success) {
      const issue =
        validated.error.issues[0]?.message ??
        "QR payload must include a valid name and URN.";
      return checkInResponse(
        {
          ok: false,
          code: "INVALID_QR_PAYLOAD",
          message: issue,
        },
        400
      );
    }

    const { name, urn } = validated.data;
    const upstreamResult = await submitCheckInToAppsScript({ name, urn });

    if (upstreamResult.success) {
      const formattedTime =
        upstreamResult.data.checkInTimeFormatted ||
        formatDisplayTimestamp(upstreamResult.data.checkInTime);

      return checkInResponse(
        {
          ok: true,
          code: "ENTRY_APPROVED",
          message: "Entry approved and recorded in Final List.",
          data: {
            name: upstreamResult.data.name,
            urn: upstreamResult.data.urn,
            checkInStatus: "DONE",
            checkInTime: formattedTime,
          },
        },
        200
      );
    }

    const errCode = upstreamResult.error.code;
    const details = upstreamResult.error.details;
    const detailName = details?.name || name;
    const detailUrn = details?.urn || urn;

    if (errCode === "ALREADY_CHECKED_IN") {
      const originalTime =
        details?.checkInTimeFormatted ||
        (details?.checkInTime ? formatDisplayTimestamp(details.checkInTime) : "");

      return checkInResponse(
        {
          ok: false,
          code: "ALREADY_CHECKED_IN",
          message: "Entry was already recorded for this student.",
          data: {
            name: detailName,
            urn: detailUrn,
            checkInStatus: "DONE",
            checkInTime: originalTime || "Recorded previously",
          },
        },
        409
      );
    }

    if (errCode === "NOT_ELIGIBLE") {
      return checkInResponse(
        {
          ok: false,
          code: "NOT_ELIGIBLE",
          message:
            "This URN was not found in the First_Year_URNs eligibility list.",
          data: {
            name: detailName,
            urn: detailUrn,
          },
        },
        403
      );
    }

    if (errCode === "REGISTRATION_NOT_FOUND") {
      return checkInResponse(
        {
          ok: false,
          code: "REGISTRATION_NOT_FOUND",
          message:
            "URN is eligible, but no matching registration exists in Final List.",
          data: {
            name: detailName,
            urn: detailUrn,
          },
        },
        404
      );
    }

    if (errCode === "NAME_MISMATCH") {
      return checkInResponse(
        {
          ok: false,
          code: "NAME_MISMATCH",
          message:
            "Scanned QR name does not match the registered student name in Final List.",
          data: {
            name: detailName,
            registeredName: details?.registeredName,
            urn: detailUrn,
          },
        },
        409
      );
    }

    if (errCode === "INVALID_QR_PAYLOAD") {
      return checkInResponse(
        {
          ok: false,
          code: "INVALID_QR_PAYLOAD",
          message: upstreamResult.error.message,
        },
        400
      );
    }

    return checkInResponse(
      {
        ok: false,
        code: "UPSTREAM_ERROR",
        message: "Unable to complete check-in verification.",
      },
      502
    );
  } catch (error) {
    if (error instanceof AuthConfigurationError) {
      console.error("[api/check-ins POST] Auth config error:", error.message);
      return checkInResponse(
        {
          ok: false,
          code: "UPSTREAM_ERROR",
          message: "Authentication service is not configured.",
        },
        500
      );
    }

    if (error instanceof GoogleSheetsConfigError) {
      console.error("[api/check-ins POST] Sheets config error:", error.message);
      return checkInResponse(
        {
          ok: false,
          code: "UPSTREAM_ERROR",
          message: "Google Sheets integration is not configured on the server.",
        },
        502
      );
    }

    if (error instanceof GoogleSheetsUpstreamError) {
      console.error("[api/check-ins POST] Upstream error:", {
        code: error.code,
        message: error.message,
        ...(error.diagnostics ? { diagnostics: error.diagnostics } : {}),
      });
      return checkInResponse(
        {
          ok: false,
          code: "UPSTREAM_ERROR",
          message: error.message,
        },
        502
      );
    }

    console.error("[api/check-ins POST] Unexpected error.");
    return checkInResponse(
      {
        ok: false,
        code: "UPSTREAM_ERROR",
        message: "Failed to process check-in request.",
      },
      502
    );
  }
}
