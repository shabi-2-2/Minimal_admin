import { z } from "zod";

export const loginCredentialsSchema = z.object({
  username: z
    .string({ error: "Username is required." })
    .trim()
    .min(1, "Username is required.")
    .max(64, "Username must be 64 characters or fewer."),
  password: z
    .string({ error: "Password is required." })
    .min(1, "Password is required.")
    .max(256, "Password must be 256 characters or fewer."),
});

export type LoginCredentials = z.infer<typeof loginCredentialsSchema>;

export const qrCheckInPayloadSchema = z.object({
  name: z
    .string({ error: "Student name is required." })
    .trim()
    .min(1, "Student name is required.")
    .max(120, "Student name must be 120 characters or fewer."),
  urn: z
    .string({ error: "URN is required." })
    .trim()
    .min(1, "URN is required.")
    .max(64, "URN must be 64 characters or fewer.")
    .transform((value) => value.toUpperCase().replace(/\s+/g, ""))
    .refine((value) => value.length > 0, "URN is required."),
});

export type QrCheckInPayload = z.infer<typeof qrCheckInPayloadSchema>;

export type ParseQrResult =
  | { ok: true; data: QrCheckInPayload }
  | { ok: false; error: string };

/**
 * Parses and validates raw QR text expecting a JSON object with non-empty `name` and `urn`.
 */
export function parseQrPayloadText(rawText: string): ParseQrResult {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: "QR code is empty." };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      error: "Invalid QR format. Expected a JSON payload containing name and URN.",
    };
  }

  if (
    typeof parsedJson !== "object" ||
    parsedJson === null ||
    Array.isArray(parsedJson)
  ) {
    return {
      ok: false,
      error: "Unexpected QR payload structure. Expected a JSON object.",
    };
  }

  const validated = qrCheckInPayloadSchema.safeParse(parsedJson);
  if (!validated.success) {
    const issue =
      validated.error.issues[0]?.message ??
      "QR payload must contain non-empty name and URN fields.";
    return { ok: false, error: issue };
  }

  return { ok: true, data: validated.data };
}
