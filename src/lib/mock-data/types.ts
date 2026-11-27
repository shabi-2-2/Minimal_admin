export type DashboardStatId =
  | "total-registrations"
  | "verified-first-year"
  | "teacher-attendance"
  | "event-check-ins";

export interface DashboardStat {
  id: DashboardStatId;
  label: string;
  value: number;
  helperText: string;
}

export interface EventMetadataItem {
  label: string;
  value: string;
}

export interface RecentActivityItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  category: "registration" | "attendance" | "check-in" | "system";
}

export type QrEmailStatus = "sent" | "pending" | "failed";

export interface RegistrationRecord {
  id: string;
  name: string;
  urn: string;
  email: string;
  phoneNumber: string;
  qrEmailStatus: QrEmailStatus;
}

export type TeacherCsvRowStatus = "valid" | "duplicate" | "invalid";

export interface TeacherCsvPreviewRow {
  rowNumber: number;
  urn: string;
  studentName: string;
  department: string;
  status: TeacherCsvRowStatus;
  note: string;
}

export interface TeacherImportSummary {
  totalRows: number;
  validUrns: number;
  duplicateUrns: number;
  invalidUrns: number;
  importedRecords: number;
}

export type CheckInStatus = "checked_in" | "pending" | "flagged";

export interface CheckInRecord {
  id: string;
  studentName: string;
  urn: string;
  checkInTime: string;
  status: CheckInStatus;
}
