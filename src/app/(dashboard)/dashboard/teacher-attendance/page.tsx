import { TeacherAttendanceView } from "@/components/dashboard/teacher-attendance-view";

export default function TeacherAttendancePage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Teacher Attendance
        </h2>
        <p className="text-sm text-muted-foreground">
          Live faculty attendance records from{" "}
          <code className="font-mono text-xs">Teacher_Attendance</code>. CSV
          imports will be enabled in Phase 4.
        </p>
      </div>

      <TeacherAttendanceView />
    </div>
  );
}
