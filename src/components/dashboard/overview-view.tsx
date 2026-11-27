"use client";

import {
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  GraduationCap,
  RefreshCw,
  Upload,
  Users,
} from "lucide-react";
import { EmptyState } from "@/components/dashboard/empty-state";
import { SheetsErrorCard } from "@/components/dashboard/sheets-error-card";
import { StatCard } from "@/components/dashboard/stat-card";
import { useSheetsEndpoint } from "@/components/dashboard/use-sheets-endpoint";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { DashboardOverviewData } from "@/lib/google-sheets/types";

const EVENT_METADATA = [
  { label: "Event Name", value: "ECLIPSE — FRESHERS' NIGHT" },
  { label: "Registration Source", value: "Google Forms" },
  { label: "Active Roster Tab", value: "Final List (Google Sheets)" },
  { label: "Attendance Import Format", value: "CSV (Phase 4)" },
] as const;

function OverviewSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading overview">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((idx) => (
          <Card key={idx} className="border border-border py-5 ring-0">
            <CardContent className="space-y-3 px-5">
              <div className="h-3.5 w-28 animate-pulse rounded bg-muted" />
              <div className="h-8 w-16 animate-pulse rounded bg-muted" />
              <div className="h-3 w-36 animate-pulse rounded bg-muted" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="border border-border py-6 ring-0 lg:col-span-2">
          <CardContent className="space-y-3 px-6">
            <div className="h-4 w-36 animate-pulse rounded bg-muted" />
            <div className="h-28 w-full animate-pulse rounded bg-muted" />
          </CardContent>
        </Card>
        <Card className="border border-border py-6 ring-0 lg:col-span-3">
          <CardContent className="space-y-3 px-6">
            <div className="h-4 w-36 animate-pulse rounded bg-muted" />
            <div className="h-28 w-full animate-pulse rounded bg-muted" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function OverviewView() {
  const { data, error, isLoading, isRefreshing, reload } =
    useSheetsEndpoint<DashboardOverviewData>("/api/dashboard");

  if (isLoading && !data) {
    return <OverviewSkeleton />;
  }

  if (error || !data) {
    return (
      <SheetsErrorCard
        message={
          error ?? "Unable to load live overview data from Google Sheets."
        }
        onRetry={reload}
        isRetrying={isRefreshing}
      />
    );
  }

  const statItems = [
    {
      id: "total-registrations",
      label: "Total Registrations",
      value: data.stats.totalRegistrations,
      helperText: data.sheets.finalList.exists
        ? "Records in Final List"
        : "Final List tab missing",
      icon: Users,
    },
    {
      id: "verified-first-year",
      label: "Verified First-Year",
      value: data.stats.verifiedFirstYearRegistrations,
      helperText: "Verified URNs in Final List",
      icon: GraduationCap,
    },
    {
      id: "teacher-attendance",
      label: "Teacher Attendance",
      value: data.stats.teacherAttendance,
      helperText: data.sheets.teacherAttendance.exists
        ? "Rows in Teacher_Attendance"
        : "Teacher_Attendance tab not created yet",
      icon: Upload,
    },
    {
      id: "event-check-ins",
      label: "Event Check-ins",
      value: data.stats.eventCheckIns,
      helperText: data.sheets.eventCheckins.exists
        ? "Checked in via Event_Checkins"
        : "Event_Checkins tab not created yet",
      icon: CheckCircle2,
    },
  ];

  const sheetStatuses = [
    data.sheets.finalList,
    data.sheets.teacherAttendance,
    data.sheets.eventCheckins,
  ];

  return (
    <div className="space-y-8">
      <section aria-labelledby="overview-stats-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="overview-stats-heading"
              className="text-sm font-medium text-foreground"
            >
              Live Event Metrics
            </h2>
            <p className="text-xs text-muted-foreground">
              Derived directly from your connected Google Spreadsheet tabs.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="border-border bg-card text-xs font-normal text-muted-foreground"
            >
              Live Google Sheets
            </Badge>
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

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statItems.map((stat) => (
            <StatCard
              key={stat.id}
              label={stat.label}
              value={stat.value}
              helperText={stat.helperText}
              icon={stat.icon}
            />
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="border border-border ring-0 lg:col-span-2">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-medium">
              <FileSpreadsheet className="size-4 text-accent" />
              Event &amp; Sheet Status
            </CardTitle>
            <CardDescription>
              Configured event pipeline and connected spreadsheet tabs.
            </CardDescription>
          </CardHeader>

          <Separator />

          <CardContent className="space-y-5 pt-4">
            <dl className="divide-y divide-border">
              {EVENT_METADATA.map((item) => (
                <div
                  key={item.label}
                  className="flex flex-col gap-0.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <dt className="text-xs text-muted-foreground">
                    {item.label}
                  </dt>
                  <dd className="text-sm font-medium text-foreground">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            <Separator />

            <div className="space-y-2">
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
                Spreadsheet Tabs
              </p>
              <div className="space-y-1.5">
                {sheetStatuses.map((sheet) => (
                  <div
                    key={sheet.sheetName}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-mono text-foreground">
                      {sheet.sheetName}
                    </span>
                    <Badge
                      variant="outline"
                      className={
                        sheet.exists
                          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border-amber-200 bg-amber-50 text-amber-800"
                      }
                    >
                      {sheet.exists
                        ? `${sheet.rowCount} rows`
                        : "Missing tab"}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="border border-border ring-0 lg:col-span-3">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-medium">
              <Clock className="size-4 text-accent" />
              Recent Activity
            </CardTitle>
            <CardDescription>
              Latest QR dispatches and check-ins found in the spreadsheet.
            </CardDescription>
          </CardHeader>

          <Separator />

          <CardContent className="pt-4">
            {data.recentActivity.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="No recent activity yet"
                description="Sent QR passes from Final List and gate arrivals from Event_Checkins will appear here."
              />
            ) : (
              <ul className="divide-y divide-border">
                {data.recentActivity.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between sm:gap-4"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-foreground">
                        {entry.title}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {entry.detail}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {entry.timestamp}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
