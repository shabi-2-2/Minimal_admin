import { z } from "zod";

export const rawSheetRowSchema = z.object({
  rowNumber: z.number().int().positive(),
  cells: z.array(z.string()),
});

export const rawSheetPayloadSchema = z.object({
  sheetName: z.string(),
  exists: z.boolean(),
  headers: z.array(z.string()),
  rowCount: z.number().int().nonnegative(),
  rows: z.array(rawSheetRowSchema),
});

export const appsScriptSuccessSchema = z.object({
  success: z.literal(true),
  action: z.literal("dashboard_read"),
  generatedAt: z.string(),
  data: z.object({
    finalList: rawSheetPayloadSchema,
    teacherAttendance: rawSheetPayloadSchema,
    eventCheckins: rawSheetPayloadSchema.optional(),
  }),
  meta: z.object({
    missingSheets: z.array(z.string()),
  }),
});

export const appsScriptErrorSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z
      .object({
        name: z.string().optional(),
        registeredName: z.string().optional(),
        urn: z.string().optional(),
        checkInStatus: z.string().optional(),
        checkInTime: z.string().optional(),
        checkInTimeFormatted: z.string().optional(),
      })
      .optional(),
  }),
});

export const appsScriptResponseSchema = z.discriminatedUnion("success", [
  appsScriptSuccessSchema,
  appsScriptErrorSchema,
]);

export const appsScriptCheckInSuccessSchema = z.object({
  success: z.literal(true),
  action: z.literal("check_in"),
  data: z.object({
    status: z.literal("DONE"),
    name: z.string(),
    urn: z.string(),
    checkInTime: z.string(),
    checkInTimeFormatted: z.string().optional(),
    timeZone: z.string().optional(),
  }),
});

export const appsScriptCheckInResponseSchema = z.discriminatedUnion("success", [
  appsScriptCheckInSuccessSchema,
  appsScriptErrorSchema,
]);

export type RawSheetRow = z.infer<typeof rawSheetRowSchema>;
export type RawSheetPayload = z.infer<typeof rawSheetPayloadSchema>;
export type AppsScriptDashboardSuccess = z.infer<typeof appsScriptSuccessSchema>;
export type AppsScriptDashboardResponse = z.infer<typeof appsScriptResponseSchema>;
export type AppsScriptCheckInSuccess = z.infer<typeof appsScriptCheckInSuccessSchema>;
export type AppsScriptCheckInResponse = z.infer<typeof appsScriptCheckInResponseSchema>;

export type QrEmailStatus = "sent" | "sending" | "pending" | "failed";
export type SheetCheckInStatus = "DONE" | "PENDING";

export interface RegistrationRecord {
  id: string;
  rowNumber: number;
  name: string;
  urn: string;
  email: string;
  phoneNumber: string;
  qrEmailStatus: QrEmailStatus;
  qrEmailSentAt: string;
  checkInStatus: SheetCheckInStatus;
  checkInTime: string;
}

export interface TeacherAttendanceRecord {
  id: string;
  rowNumber: number;
  urn: string;
  studentName: string;
  department: string;
  markedBy: string;
  status: string;
  recordedAt: string;
}

export type CheckInStatus = "checked_in" | "pending" | "flagged";

export interface CheckInRecord {
  id: string;
  rowNumber: number;
  studentName: string;
  urn: string;
  checkInTime: string;
  status: CheckInStatus;
}

export interface SheetMetadata {
  sheetName: string;
  exists: boolean;
  rowCount: number;
  headers: string[];
}

export interface RecentActivityItem {
  id: string;
  title: string;
  detail: string;
  timestamp: string;
  category: "registration" | "attendance" | "check-in" | "system";
}

export interface DashboardOverviewData {
  stats: {
    totalRegistrations: number;
    verifiedFirstYearRegistrations: number;
    teacherAttendance: number;
    eventCheckIns: number;
    pendingCheckIns: number;
  };
  sheets: {
    finalList: SheetMetadata;
    teacherAttendance: SheetMetadata;
    missingSheets: string[];
  };
  recentActivity: RecentActivityItem[];
  generatedAt: string;
}

export interface RegistrationsResponseData {
  records: RegistrationRecord[];
  sheet: SheetMetadata;
  generatedAt: string;
}

export interface TeacherAttendanceResponseData {
  records: TeacherAttendanceRecord[];
  sheet: SheetMetadata;
  generatedAt: string;
}

export interface CheckInsResponseData {
  records: CheckInRecord[];
  sheet: SheetMetadata;
  generatedAt: string;
}

export type CheckInOutcomeCode =
  | "ENTRY_APPROVED"
  | "ALREADY_CHECKED_IN"
  | "NOT_ELIGIBLE"
  | "INVALID_QR_PAYLOAD"
  | "REGISTRATION_NOT_FOUND"
  | "NAME_MISMATCH"
  | "UPSTREAM_ERROR";

export interface CheckInApiResponse {
  ok: boolean;
  code: CheckInOutcomeCode;
  message: string;
  data?: {
    name: string;
    registeredName?: string;
    urn: string;
    checkInStatus?: SheetCheckInStatus;
    checkInTime?: string;
  };
}
