import { handleProtectedSheetsGet } from "@/lib/google-sheets/api-handler";
import { buildTeacherAttendanceResponse } from "@/lib/google-sheets/transformers";

export async function GET() {
  return handleProtectedSheetsGet(
    "api/teacher-attendance",
    buildTeacherAttendanceResponse
  );
}
