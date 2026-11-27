"use client";

import { useMemo } from "react";
import { RefreshCw, Upload } from "lucide-react";
import { CsvUpload } from "@/components/dashboard/csv-upload";
import { DataTable, type DataTableColumn } from "@/components/dashboard/data-table";
import { EmptyState } from "@/components/dashboard/empty-state";
import { SheetsErrorCard } from "@/components/dashboard/sheets-error-card";
import { useSheetsEndpoint } from "@/components/dashboard/use-sheets-endpoint";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type {
  TeacherAttendanceRecord,
  TeacherAttendanceResponseData,
} from "@/lib/google-sheets/types";

function TeacherAttendanceSkeleton() {
  return (
    <div
      className="space-y-5"
      aria-busy="true"
      aria-label="Loading teacher attendance"
    >
      <div className="h-14 animate-pulse rounded-xl border border-border bg-card" />
      <div className="h-56 animate-pulse rounded-xl border border-border bg-card" />
    </div>
  );
}

export function TeacherAttendanceView() {
  const { data, error, isLoading, isRefreshing, reload } =
    useSheetsEndpoint<TeacherAttendanceResponseData>("/api/teacher-attendance");

  const records = useMemo(() => data?.records ?? [], [data]);

  const columns: readonly DataTableColumn<TeacherAttendanceRecord>[] = [
    {
      key: "rowNumber",
      header: "Row",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          #{row.rowNumber}
        </span>
      ),
    },
    {
      key: "urn",
      header: "URN",
      cell: (row) => (
        <span className="font-mono text-xs text-foreground">{row.urn}</span>
      ),
    },
    {
      key: "studentName",
      header: "Student Name",
      cell: (row) => (
        <span className="font-medium text-foreground">{row.studentName}</span>
      ),
    },
    {
      key: "department",
      header: "Department",
      cell: (row) => (
        <span className="text-muted-foreground">{row.department}</span>
      ),
    },
    {
      key: "markedBy",
      header: "Marked By",
      cell: (row) => (
        <span className="text-muted-foreground">{row.markedBy}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => (
        <Badge
          variant="outline"
          className="border-border bg-background text-foreground"
        >
          {row.status}
        </Badge>
      ),
    },
    {
      key: "recordedAt",
      header: "Recorded At",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.recordedAt}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {isLoading && !data ? (
        <TeacherAttendanceSkeleton />
      ) : error || !data ? (
        <SheetsErrorCard
          title="Unable to load Teacher_Attendance"
          message={
            error ??
            "Could not fetch teacher attendance records from Google Sheets."
          }
          onRetry={reload}
          isRetrying={isRefreshing}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Badge
                variant="outline"
                className="border-border bg-background px-2.5 py-1 font-normal text-foreground"
              >
                Total Records: {records.length}
              </Badge>
              <span>Source: {data.sheet.sheetName}</span>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={reload}
              disabled={isRefreshing}
              className="gap-1.5"
            >
              <RefreshCw
                className={isRefreshing ? "size-3.5 animate-spin" : "size-3.5"}
              />
              Refresh
            </Button>
          </div>

          <DataTable
            data={records}
            columns={columns}
            getRowKey={(row) => row.id}
            emptyState={
              <EmptyState
                icon={Upload}
                title={
                  data.sheet.exists
                    ? "No teacher attendance records yet"
                    : "Teacher_Attendance tab not created yet"
                }
                description={
                  data.sheet.exists
                    ? "The Teacher_Attendance sheet currently has no rows."
                    : "Create the Teacher_Attendance tab in Google Sheets or wait for Phase 4 CSV import."
                }
              />
            }
          />
        </div>
      )}

      <CsvUpload />
    </div>
  );
}
