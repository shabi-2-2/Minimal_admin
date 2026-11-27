import { CsvUpload } from "@/components/dashboard/csv-upload";
import {
  MOCK_TEACHER_CSV_PREVIEW,
  MOCK_TEACHER_IMPORT_SUMMARY,
} from "@/lib/mock-data";

export default function TeacherAttendancePage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Teacher Attendance Import
        </h2>
        <p className="text-sm text-muted-foreground">
          Validate and preview faculty attendance CSV files before merging with
          verified first-year student registrations.
        </p>
      </div>

      <CsvUpload
        previewRows={MOCK_TEACHER_CSV_PREVIEW}
        mockSummary={MOCK_TEACHER_IMPORT_SUMMARY}
      />
    </div>
  );
}
