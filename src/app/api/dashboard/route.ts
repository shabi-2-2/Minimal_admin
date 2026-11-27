import { handleProtectedSheetsGet } from "@/lib/google-sheets/api-handler";
import { buildDashboardOverviewResponse } from "@/lib/google-sheets/transformers";

export async function GET() {
  return handleProtectedSheetsGet(
    "api/dashboard",
    buildDashboardOverviewResponse
  );
}
