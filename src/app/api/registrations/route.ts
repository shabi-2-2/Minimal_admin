import { handleProtectedSheetsGet } from "@/lib/google-sheets/api-handler";
import { buildRegistrationsResponse } from "@/lib/google-sheets/transformers";

export async function GET() {
  return handleProtectedSheetsGet(
    "api/registrations",
    buildRegistrationsResponse
  );
}
