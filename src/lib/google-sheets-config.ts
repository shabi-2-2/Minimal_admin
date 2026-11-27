export interface GoogleSheetShortcut {
  id:
    | "form-responses"
    | "first-year-urns"
    | "teacher-attendance"
    | "final-list"
    | "event-check-ins";
  label: string;
  description: string;
  href: string;
  isPlaceholder: true;
}

/**
 * Central placeholder configuration for Google Sheets shortcuts.
 * Replace the placeholder URLs in Phase 3 when connecting live spreadsheets.
 */
export const GOOGLE_SHEETS_SHORTCUTS: readonly GoogleSheetShortcut[] = [
  {
    id: "form-responses",
    label: "Form Responses / Registrations",
    description: "Raw student submissions from Google Forms",
    href: "https://docs.google.com/spreadsheets/d/PLACEHOLDER_FORM_RESPONSES_SHEET_ID",
    isPlaceholder: true,
  },
  {
    id: "first-year-urns",
    label: "First-Year URNs",
    description: "Official university roll number verification list",
    href: "https://docs.google.com/spreadsheets/d/PLACEHOLDER_FIRST_YEAR_URNS_SHEET_ID",
    isPlaceholder: true,
  },
  {
    id: "teacher-attendance",
    label: "Teacher Attendance",
    description: "Imported faculty attendance records",
    href: "https://docs.google.com/spreadsheets/d/PLACEHOLDER_TEACHER_ATTENDANCE_SHEET_ID",
    isPlaceholder: true,
  },
  {
    id: "final-list",
    label: "Final List",
    description: "Consolidated eligible student roster",
    href: "https://docs.google.com/spreadsheets/d/PLACEHOLDER_FINAL_LIST_SHEET_ID",
    isPlaceholder: true,
  },
  {
    id: "event-check-ins",
    label: "Event Check-ins",
    description: "Gate entry verification log",
    href: "https://docs.google.com/spreadsheets/d/PLACEHOLDER_EVENT_CHECKINS_SHEET_ID",
    isPlaceholder: true,
  },
] as const;
