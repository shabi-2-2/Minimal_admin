"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, RefreshCw, Search, X } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/dashboard/data-table";
import { EmptyState } from "@/components/dashboard/empty-state";
import { SheetsErrorCard } from "@/components/dashboard/sheets-error-card";
import { useSheetsEndpoint } from "@/components/dashboard/use-sheets-endpoint";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  CheckInRecord,
  CheckInsResponseData,
  CheckInStatus,
} from "@/lib/google-sheets/types";

const CHECK_IN_STATUS_CONFIG: Record<
  CheckInStatus,
  { label: string; className: string }
> = {
  checked_in: {
    label: "Checked In",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  pending: {
    label: "Pending",
    className: "border-border bg-background text-muted-foreground",
  },
  flagged: {
    label: "Flagged",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
};

function CheckInsSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading check-ins">
      <div className="h-16 animate-pulse rounded-xl border border-border bg-card" />
      <div className="h-64 animate-pulse rounded-xl border border-border bg-card" />
    </div>
  );
}

export function CheckInsView() {
  const [query, setQuery] = useState("");
  const { data, error, isLoading, isRefreshing, reload } =
    useSheetsEndpoint<CheckInsResponseData>("/api/check-ins");

  const records = useMemo(() => data?.records ?? [], [data]);

  const filteredRecords = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return records;
    }

    return records.filter(
      (record) =>
        record.studentName.toLowerCase().includes(normalized) ||
        record.urn.toLowerCase().includes(normalized)
    );
  }, [query, records]);

  const checkedInCount = useMemo(
    () => records.filter((record) => record.status === "checked_in").length,
    [records]
  );

  if (isLoading && !data) {
    return <CheckInsSkeleton />;
  }

  if (error || !data) {
    return (
      <SheetsErrorCard
        title="Unable to load Event_Checkins"
        message={
          error ?? "Could not fetch check-in records from Google Sheets."
        }
        onRetry={reload}
        isRetrying={isRefreshing}
      />
    );
  }

  const columns: readonly DataTableColumn<CheckInRecord>[] = [
    {
      key: "studentName",
      header: "Student Name",
      cell: (row) => (
        <span className="font-medium text-foreground">{row.studentName}</span>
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
      key: "checkInTime",
      header: "Check-in Time",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.checkInTime}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (row) => {
        const status = CHECK_IN_STATUS_CONFIG[row.status];
        return (
          <Badge variant="outline" className={status.className}>
            {status.label}
          </Badge>
        );
      },
    },
  ];

  const hasQuery = query.trim().length > 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by student name or URN..."
            aria-label="Search check-ins by student name or URN"
            className="h-9 bg-background pr-9 pl-9"
          />
          {hasQuery ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear check-in search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge
            variant="outline"
            className="border-border bg-background px-2.5 py-1 font-normal text-foreground"
          >
            Checked In: {checkedInCount} / {records.length}
          </Badge>
          {hasQuery ? (
            <span className="tabular-nums">
              Showing {filteredRecords.length} of {records.length}
            </span>
          ) : (
            <span>Source: {data.sheet.sheetName}</span>
          )}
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
      </div>

      <DataTable
        data={filteredRecords}
        columns={columns}
        getRowKey={(row) => row.id}
        emptyState={
          <EmptyState
            icon={CheckCircle2}
            title={
              hasQuery
                ? "No matching check-ins"
                : data.sheet.exists
                  ? "No check-in records yet"
                  : "Event_Checkins tab not created yet"
            }
            description={
              hasQuery
                ? "No check-in records match that name or URN. Try another query or clear the filter."
                : data.sheet.exists
                  ? "The Event_Checkins sheet currently has no check-in rows."
                  : "Create or populate the Event_Checkins tab in Google Sheets when gate check-ins begin."
            }
            action={
              hasQuery ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setQuery("")}
                >
                  Clear search
                </Button>
              ) : undefined
            }
          />
        }
      />
    </div>
  );
}
