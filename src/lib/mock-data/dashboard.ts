import type {
  DashboardStat,
  EventMetadataItem,
  RecentActivityItem,
} from "@/lib/mock-data/types";

export const MOCK_DASHBOARD_STATS: readonly DashboardStat[] = [
  {
    id: "total-registrations",
    label: "Total Registrations",
    value: 418,
    helperText: "Mock count · Phase 2 preview",
  },
  {
    id: "verified-first-year",
    label: "Verified First-Year Students",
    value: 374,
    helperText: "Matched against URN roster",
  },
  {
    id: "teacher-attendance",
    label: "Teacher Attendance",
    value: 356,
    helperText: "Latest CSV preview batch",
  },
  {
    id: "event-check-ins",
    label: "Event Check-ins",
    value: 289,
    helperText: "Gate arrivals recorded",
  },
] as const;

export const EVENT_INFORMATION: readonly EventMetadataItem[] = [
  { label: "Event Name", value: "ECLIPSE — FRESHERS' NIGHT" },
  { label: "Registration Source", value: "Google Forms" },
  { label: "Data Source", value: "Google Sheets" },
  { label: "Attendance Import Format", value: "CSV" },
] as const;

export const MOCK_RECENT_ACTIVITY: readonly RecentActivityItem[] = [
  {
    id: "act-1",
    title: "QR pass dispatch batch completed",
    detail: "18 confirmation emails queued via mock status feed",
    timestamp: "10 mins ago",
    category: "registration",
  },
  {
    id: "act-2",
    title: "Teacher attendance CSV previewed",
    detail: "Sample roster reviewed (356 valid URNs, 8 duplicates)",
    timestamp: "42 mins ago",
    category: "attendance",
  },
  {
    id: "act-3",
    title: "Gate check-in window snapshot",
    detail: "289 student check-ins logged in sample dataset",
    timestamp: "1 hour ago",
    category: "check-in",
  },
  {
    id: "act-4",
    title: "Phase 2 mock data mode active",
    detail: "Live Google Sheets integration scheduled for Phase 3",
    timestamp: "Today",
    category: "system",
  },
] as const;
