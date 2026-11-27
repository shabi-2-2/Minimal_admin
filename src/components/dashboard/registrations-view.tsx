"use client";

import { useMemo, useState } from "react";
import { RefreshCw, Search, Users, X } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/dashboard/data-table";
import { EmptyState } from "@/components/dashboard/empty-state";
import { SheetsErrorCard } from "@/components/dashboard/sheets-error-card";
import { useSheetsEndpoint } from "@/components/dashboard/use-sheets-endpoint";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  QrEmailStatus,
  RegistrationRecord,
  RegistrationsResponseData,
  SheetCheckInStatus,
} from "@/lib/google-sheets/types";

const QR_STATUS_CONFIG: Record<
  QrEmailStatus,
  { label: string; className: string }
> = {
  sent: {
    label: "Sent",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  sending: {
    label: "Sending",
    className: "border-sky-200 bg-sky-50 text-sky-800",
  },
  pending: {
    label: "Pending",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  failed: {
    label: "Failed",
    className: "border-red-200 bg-red-50 text-red-800",
  },
};

const CHECK_IN_BADGE_CONFIG: Record<
  SheetCheckInStatus,
  { label: string; className: string }
> = {
  DONE: {
    label: "DONE",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  PENDING: {
    label: "PENDING",
    className: "border-border bg-background text-muted-foreground",
  },
};

function RegistrationsSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading registrations">
      <div className="h-16 animate-pulse rounded-xl border border-border bg-card" />
      <div className="h-64 animate-pulse rounded-xl border border-border bg-card" />
    </div>
  );
}

export function RegistrationsView() {
  const [query, setQuery] = useState("");
  const { data, error, isLoading, isRefreshing, reload } =
    useSheetsEndpoint<RegistrationsResponseData>("/api/registrations");

  const records = useMemo(() => data?.records ?? [], [data]);

  const filteredRecords = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return records;
    }

    return records.filter(
      (record) =>
        record.name.toLowerCase().includes(normalized) ||
        record.urn.toLowerCase().includes(normalized)
    );
  }, [query, records]);

  if (isLoading && !data) {
    return <RegistrationsSkeleton />;
  }

  if (error || !data) {
    return (
      <SheetsErrorCard
        title="Unable to load Final List registrations"
        message={
          error ?? "Could not fetch student registrations from Google Sheets."
        }
        onRetry={reload}
        isRetrying={isRefreshing}
      />
    );
  }

  const columns: readonly DataTableColumn<RegistrationRecord>[] = [
    {
      key: "name",
      header: "Name",
      cell: (row) => (
        <span className="font-medium text-foreground">{row.name}</span>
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
      key: "email",
      header: "Email",
      cell: (row) => (
        <span className="text-muted-foreground">{row.email}</span>
      ),
    },
    {
      key: "phone",
      header: "Phone Number",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.phoneNumber}
        </span>
      ),
    },
    {
      key: "qrStatus",
      header: "QR Email Status",
      cell: (row) => {
        const status = QR_STATUS_CONFIG[row.qrEmailStatus];
        return (
          <Badge variant="outline" className={status.className}>
            {status.label}
          </Badge>
        );
      },
    },
    {
      key: "checkInStatus",
      header: "Check-in Status",
      cell: (row) => {
        const badge = CHECK_IN_BADGE_CONFIG[row.checkInStatus];
        return (
          <Badge variant="outline" className={badge.className}>
            {badge.label}
          </Badge>
        );
      },
    },
    {
      key: "checkInTime",
      header: "Check-in Time",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.checkInTime || "—"}
        </span>
      ),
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
            aria-label="Search registrations by name or URN"
            className="h-9 bg-background pr-9 pl-9"
          />
          {hasQuery ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear registration search"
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
            Total Records: {records.length}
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
            icon={Users}
            title={
              hasQuery
                ? "No matching registrations"
                : data.sheet.exists
                  ? "No registrations in Final List"
                  : "Final List tab not found"
            }
            description={
              hasQuery
                ? "No student records match that name or URN. Try another query or clear the search filter."
                : data.sheet.exists
                  ? "The Final List sheet currently has no eligible registration rows."
                  : "Ensure the Final List sheet exists in your Google Spreadsheet."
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
