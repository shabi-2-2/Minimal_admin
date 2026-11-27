import { handleProtectedSheetsGet } from "@/lib/google-sheets/api-handler";
import { buildCheckInsResponse } from "@/lib/google-sheets/transformers";

export async function GET() {
  return handleProtectedSheetsGet("api/check-ins", buildCheckInsResponse);
}
