export interface GoogleSheetShortcut {
  id:
    | "form-responses"
    | "first-year-urns"
    | "teacher-attendance"
    | "final-list"
    | "event-check-ins";
  tabName: string;
  label: string;
  description: string;
  href: string;
  isPlaceholder: boolean;
}

/**
 * Replace PLACEHOLDER_SPREADSHEET_ID (and optional per-tab gid values)
 * once the live spreadsheet URL is ready.
 */
const SPREADSHEET_BASE_URL =
  "https://docs.google.com/spreadsheets/d/PLACEHOLDER_SPREADSHEET_ID/edit";

/**
 * Central configuration for Google Sheets shortcuts shown in the dashboard.
 */
export const GOOGLE_SHEETS_SHORTCUTS: readonly GoogleSheetShortcut[] = [
  {
    id: "form-responses",
    tabName: "Form Responses 1",
    label: "Form Responses / Registrations",
    description: "Raw student submissions from Google Forms",
    href: `${SPREADSHEET_BASE_URL}#gid=PLACEHOLDER_FORM_RESPONSES_GID`,
    isPlaceholder: true,
  },
  {
    id: "first-year-urns",
    tabName: "First_Year_URNs",
    label: "First-Year URNs",
    description: "Official university roll number verification list",
    href: `${SPREADSHEET_BASE_URL}#gid=PLACEHOLDER_FIRST_YEAR_URNS_GID`,
    isPlaceholder: true,
  },
  {
    id: "teacher-attendance",
    tabName: "Teacher_Attendance",
    label: "Teacher Attendance",
    description: "Imported faculty attendance records",
    href: `${SPREADSHEET_BASE_URL}#gid=PLACEHOLDER_TEACHER_ATTENDANCE_GID`,
    isPlaceholder: true,
  },
  {
    id: "final-list",
    tabName: "Final List",
    label: "Final List",
    description: "Verified first-year student roster and QR email status",
    href: `${SPREADSHEET_BASE_URL}#gid=PLACEHOLDER_FINAL_LIST_GID`,
    isPlaceholder: true,
  },
  {
    id: "event-check-ins",
    tabName: "Event_Checkins",
    label: "Event Check-ins",
    description: "Gate entry verification log",
    href: `${SPREADSHEET_BASE_URL}#gid=PLACEHOLDER_EVENT_CHECKINS_GID`,
    isPlaceholder: true,
  },
] as const;
