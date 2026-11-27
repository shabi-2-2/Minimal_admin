import "server-only";
import type {
  AppsScriptDashboardSuccess,
  CheckInRecord,
  CheckInsResponseData,
  DashboardOverviewData,
  QrEmailStatus,
  RawSheetPayload,
  RecentActivityItem,
  RegistrationRecord,
  RegistrationsResponseData,
  SheetCheckInStatus,
  SheetMetadata,
  TeacherAttendanceRecord,
  TeacherAttendanceResponseData,
} from "@/lib/google-sheets/types";

/**
 * Matches Apps Script's normalizeURN helper:
 * trim, uppercase, remove internal whitespace.
 */
export function normalizeUrn(value: string | undefined): string {
  return String(value ?? "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "");
}

function getHeaderIndex(headers: readonly string[], candidates: readonly string[]): number {
  const normalized = headers.map((h) => h.trim().toLowerCase());
  for (const candidate of candidates) {
    const idx = normalized.indexOf(candidate.toLowerCase());
    if (idx !== -1) {
      return idx;
    }
  }
  return -1;
}

function readCell(cells: readonly string[], index: number): string {
  if (index < 0 || index >= cells.length) {
    return "";
  }
  return cells[index]?.trim() ?? "";
}

function normalizeQrEmailStatus(rawStatus: string): QrEmailStatus {
  const normalized = rawStatus.trim().toUpperCase();
  if (normalized === "SENT") {
    return "sent";
  }
  if (normalized === "SENDING") {
    return "sending";
  }
  if (normalized === "FAILED") {
    return "failed";
  }
  return "pending";
}

function normalizeSheetCheckInStatus(rawStatus: string): SheetCheckInStatus {
  const normalized = rawStatus.trim().toUpperCase();
  return normalized === "DONE" ? "DONE" : "PENDING";
}

function toSheetMetadata(sheet: RawSheetPayload): SheetMetadata {
  return {
    sheetName: sheet.sheetName,
    exists: sheet.exists,
    rowCount: sheet.rowCount,
    headers: sheet.headers,
  };
}

export function formatDisplayTimestamp(isoOrRaw: string): string {
  const trimmed = isoOrRaw.trim();
  if (!trimmed) {
    return "";
  }

  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) {
    return trimmed;
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(parsed));
}

export function transformFinalListRecords(
  sheet: RawSheetPayload
): RegistrationRecord[] {
  if (!sheet.exists || sheet.headers.length === 0 || sheet.rows.length === 0) {
    return [];
  }

  const headers = sheet.headers;
  const nameIndex = getHeaderIndex(headers, ["Name", "Full Name"]);
  const urnIndex = getHeaderIndex(headers, ["URN"]);
  const emailIndex = getHeaderIndex(headers, ["Email", "Email Address"]);
  const phoneIndex = getHeaderIndex(headers, [
    "Phone Number",
    "Phone",
    "Mobile",
    "Mobile Number",
    "Contact",
    "Contact Number",
  ]);
  const statusIndex = getHeaderIndex(headers, ["QR_Email_Status"]);
  const sentAtIndex = getHeaderIndex(headers, ["QR_Email_Sent_At"]);
  const checkInStatusIndex = getHeaderIndex(headers, [
    "Check-in Status",
    "Checkin_Status",
    "Check_In_Status",
  ]);
  const checkInTimeIndex = getHeaderIndex(headers, [
    "Check-in Time",
    "Checkin_Time",
    "Check_In_Time",
  ]);

  const records: RegistrationRecord[] = [];

  for (const row of sheet.rows) {
    const name = readCell(row.cells, nameIndex);
    const urn = normalizeUrn(readCell(row.cells, urnIndex));
    const email = readCell(row.cells, emailIndex);
    const phoneNumber = readCell(row.cells, phoneIndex);
    const qrEmailStatus = normalizeQrEmailStatus(
      readCell(row.cells, statusIndex)
    );
    const qrEmailSentAt = readCell(row.cells, sentAtIndex);
    const checkInStatus = normalizeSheetCheckInStatus(
      readCell(row.cells, checkInStatusIndex)
    );
    const rawCheckInTime = readCell(row.cells, checkInTimeIndex);
    const checkInTime =
      checkInStatus === "DONE" ? formatDisplayTimestamp(rawCheckInTime) : "";

    if (!name && !urn && !email) {
      continue;
    }

    records.push({
      id: `final-row-${row.rowNumber}`,
      rowNumber: row.rowNumber,
      name: name || "Unnamed Student",
      urn: urn || "—",
      email: email || "—",
      phoneNumber: phoneNumber || "—",
      qrEmailStatus,
      qrEmailSentAt,
      checkInStatus,
      checkInTime,
    });
  }

  return records;
}

export function transformTeacherAttendanceRecords(
  sheet: RawSheetPayload
): TeacherAttendanceRecord[] {
  if (!sheet.exists || sheet.headers.length === 0 || sheet.rows.length === 0) {
    return [];
  }

  const headers = sheet.headers;
  const urnIndex = getHeaderIndex(headers, ["URN"]);
  const nameIndex = getHeaderIndex(headers, [
    "Student Name",
    "Name",
    "Full Name",
  ]);
  const deptIndex = getHeaderIndex(headers, ["Department", "Branch"]);
  const markedByIndex = getHeaderIndex(headers, [
    "Marked By",
    "Marked_By",
    "Teacher",
    "Faculty",
  ]);
  const statusIndex = getHeaderIndex(headers, [
    "Status",
    "Attendance_Status",
    "Attendance",
  ]);
  const recordedAtIndex = getHeaderIndex(headers, [
    "Imported_At",
    "Imported At",
    "Recorded_At",
    "Timestamp",
    "Date",
  ]);

  const records: TeacherAttendanceRecord[] = [];

  for (const row of sheet.rows) {
    const rawUrn = readCell(row.cells, urnIndex);
    const urn = normalizeUrn(rawUrn);
    const studentName = readCell(row.cells, nameIndex);
    const department = readCell(row.cells, deptIndex);
    const markedBy = readCell(row.cells, markedByIndex);
    const status = readCell(row.cells, statusIndex);
    const recordedAt = readCell(row.cells, recordedAtIndex);

    if (!urn && !studentName) {
      continue;
    }

    records.push({
      id: `teacher-row-${row.rowNumber}`,
      rowNumber: row.rowNumber,
      urn: urn || "—",
      studentName: studentName || "—",
      department: department || "—",
      markedBy: markedBy || "—",
      status: status || "Present",
      recordedAt: formatDisplayTimestamp(recordedAt) || "—",
    });
  }

  return records;
}

export function buildRegistrationsResponse(
  payload: AppsScriptDashboardSuccess
): RegistrationsResponseData {
  return {
    records: transformFinalListRecords(payload.data.finalList),
    sheet: toSheetMetadata(payload.data.finalList),
    generatedAt: payload.generatedAt,
  };
}

export function buildTeacherAttendanceResponse(
  payload: AppsScriptDashboardSuccess
): TeacherAttendanceResponseData {
  return {
    records: transformTeacherAttendanceRecords(payload.data.teacherAttendance),
    sheet: toSheetMetadata(payload.data.teacherAttendance),
    generatedAt: payload.generatedAt,
  };
}

/**
 * Derives event check-in records directly from Final List (single source of truth).
 */
export function buildCheckInsResponse(
  payload: AppsScriptDashboardSuccess
): CheckInsResponseData {
  const registrations = transformFinalListRecords(payload.data.finalList);
  const records: CheckInRecord[] = registrations.map((reg) => ({
    id: `checkin-${reg.id}`,
    rowNumber: reg.rowNumber,
    studentName: reg.name,
    urn: reg.urn,
    checkInTime: reg.checkInTime || "—",
    status: reg.checkInStatus === "DONE" ? "checked_in" : "pending",
  }));

  return {
    records,
    sheet: toSheetMetadata(payload.data.finalList),
    generatedAt: payload.generatedAt,
  };
}

export function buildDashboardOverviewResponse(
  payload: AppsScriptDashboardSuccess
): DashboardOverviewData {
  const registrations = transformFinalListRecords(payload.data.finalList);
  const teacherRecords = transformTeacherAttendanceRecords(
    payload.data.teacherAttendance
  );

  const verifiedFirstYearRegistrations = registrations.filter(
    (record) => record.urn !== "—" && record.urn.length > 0
  ).length;

  const eventCheckIns = registrations.filter(
    (record) => record.checkInStatus === "DONE"
  ).length;
  const pendingCheckIns = registrations.length - eventCheckIns;

  const recentActivity: RecentActivityItem[] = [];

  const recentCheckedIn = registrations
    .filter((record) => record.checkInStatus === "DONE")
    .slice(-3)
    .reverse();

  for (const reg of recentCheckedIn) {
    recentActivity.push({
      id: `chk-${reg.id}`,
      title: `${reg.name} checked in`,
      detail: `URN ${reg.urn} · Final List`,
      timestamp: reg.checkInTime || "DONE",
      category: "check-in",
    });
  }

  const sentRegistrations = registrations
    .filter((record) => record.qrEmailStatus === "sent")
    .slice(-2)
    .reverse();

  for (const reg of sentRegistrations) {
    recentActivity.push({
      id: `qr-${reg.id}`,
      title: `QR pass sent to ${reg.name}`,
      detail: `URN ${reg.urn} · Final List`,
      timestamp: formatDisplayTimestamp(reg.qrEmailSentAt) || "Sent",
      category: "registration",
    });
  }

  return {
    stats: {
      totalRegistrations: registrations.length,
      verifiedFirstYearRegistrations,
      teacherAttendance: teacherRecords.length,
      eventCheckIns,
      pendingCheckIns,
    },
    sheets: {
      finalList: toSheetMetadata(payload.data.finalList),
      teacherAttendance: toSheetMetadata(payload.data.teacherAttendance),
      missingSheets: payload.meta.missingSheets,
    },
    recentActivity: recentActivity.slice(0, 5),
    generatedAt: payload.generatedAt,
  };
}
