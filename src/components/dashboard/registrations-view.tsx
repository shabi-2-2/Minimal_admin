"use client";

import { useMemo, useState } from "react";
import { Search, Users, X } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/dashboard/data-table";
import { EmptyState } from "@/components/dashboard/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { QrEmailStatus, RegistrationRecord } from "@/lib/mock-data";

const QR_STATUS_CONFIG: Record<
  QrEmailStatus,
  { label: string; className: string }
> = {
  sent: {
    label: "Sent",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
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

interface RegistrationsViewProps {
  records: readonly RegistrationRecord[];
}

export function RegistrationsView({ records }: RegistrationsViewProps) {
  const [query, setQuery] = useState("");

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
            <span>Mock Phase 2 dataset</span>
          )}
        </div>
      </div>

      <DataTable
        data={filteredRecords}
        columns={columns}
        getRowKey={(row) => row.id}
        emptyState={
          <EmptyState
            icon={Users}
            title="No matching registrations"
            description="No mock student records match that name or URN. Try another query or clear the search filter."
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
