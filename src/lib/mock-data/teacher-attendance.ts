import type {
  TeacherCsvPreviewRow,
  TeacherImportSummary,
} from "@/lib/mock-data/types";

export const MOCK_TEACHER_CSV_PREVIEW: readonly TeacherCsvPreviewRow[] = [
  {
    rowNumber: 1,
    urn: "2026CSE014",
    studentName: "Aarav Sharma",
    department: "Computer Science",
    status: "valid",
    note: "Ready for import",
  },
  {
    rowNumber: 2,
    urn: "2026ECE029",
    studentName: "Ananya Nair",
    department: "Electronics",
    status: "valid",
    note: "Ready for import",
  },
  {
    rowNumber: 3,
    urn: "2026CSE014",
    studentName: "Aarav Sharma",
    department: "Computer Science",
    status: "duplicate",
    note: "Duplicate URN in uploaded file",
  },
  {
    rowNumber: 4,
    urn: "2026IT019",
    studentName: "Kabir Malhotra",
    department: "Information Tech",
    status: "valid",
    note: "Ready for import",
  },
  {
    rowNumber: 5,
    urn: "INVALID-889",
    studentName: "Unknown Entry",
    department: "Mechanical",
    status: "invalid",
    note: "Does not match first-year URN pattern",
  },
  {
    rowNumber: 6,
    urn: "2026AI011",
    studentName: "Sana Siddiqui",
    department: "Artificial Intelligence",
    status: "valid",
    note: "Ready for import",
  },
] as const;

export const MOCK_TEACHER_IMPORT_SUMMARY: TeacherImportSummary = {
  totalRows: 370,
  validUrns: 356,
  duplicateUrns: 8,
  invalidUrns: 6,
  importedRecords: 356,
};
