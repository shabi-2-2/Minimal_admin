import type { CheckInRecord } from "@/lib/mock-data/types";

export const MOCK_CHECK_INS: readonly CheckInRecord[] = [
  {
    id: "chk-001",
    studentName: "Aarav Sharma",
    urn: "2026CSE014",
    checkInTime: "18:42 IST",
    status: "checked_in",
  },
  {
    id: "chk-002",
    studentName: "Ananya Nair",
    urn: "2026ECE029",
    checkInTime: "18:46 IST",
    status: "checked_in",
  },
  {
    id: "chk-003",
    studentName: "Meera Krishnan",
    urn: "2026CSE052",
    checkInTime: "18:51 IST",
    status: "checked_in",
  },
  {
    id: "chk-004",
    studentName: "Rohan Verma",
    urn: "2026ME008",
    checkInTime: "—",
    status: "pending",
  },
  {
    id: "chk-005",
    studentName: "Diya Chatterjee",
    urn: "2026ECE041",
    checkInTime: "19:04 IST",
    status: "checked_in",
  },
  {
    id: "chk-006",
    studentName: "Kabir Malhotra",
    urn: "2026IT019",
    checkInTime: "19:09 IST",
    status: "flagged",
  },
  {
    id: "chk-007",
    studentName: "Ishaan Kulkarni",
    urn: "2026CSE087",
    checkInTime: "19:15 IST",
    status: "checked_in",
  },
  {
    id: "chk-008",
    studentName: "Sana Siddiqui",
    urn: "2026AI011",
    checkInTime: "—",
    status: "pending",
  },
  {
    id: "chk-009",
    studentName: "Vivaan Deshmukh",
    urn: "2026CE023",
    checkInTime: "19:22 IST",
    status: "checked_in",
  },
  {
    id: "chk-010",
    studentName: "Tara Banerjee",
    urn: "2026IT064",
    checkInTime: "19:27 IST",
    status: "checked_in",
  },
] as const;
