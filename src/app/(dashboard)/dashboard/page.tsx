import {
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  GraduationCap,
  Upload,
  Users,
} from "lucide-react";
import { StatCard } from "@/components/dashboard/stat-card";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  EVENT_INFORMATION,
  MOCK_DASHBOARD_STATS,
  MOCK_RECENT_ACTIVITY,
  type DashboardStatId,
} from "@/lib/mock-data";

const STAT_ICON_MAP: Record<DashboardStatId, typeof Users> = {
  "total-registrations": Users,
  "verified-first-year": GraduationCap,
  "teacher-attendance": Upload,
  "event-check-ins": CheckCircle2,
};

export default function DashboardOverviewPage() {
  return (
    <div className="space-y-8">
      {/* Mock statistics grid */}
      <section aria-labelledby="overview-stats-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="overview-stats-heading"
              className="text-sm font-medium text-foreground"
            >
              Event Metrics Summary
            </h2>
            <p className="text-xs text-muted-foreground">
              Snapshot figures from the Phase 2 mock dataset.
            </p>
          </div>
          <Badge
            variant="outline"
            className="border-border bg-card text-xs font-normal text-muted-foreground"
          >
            Mock Data · Phase 2
          </Badge>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {MOCK_DASHBOARD_STATS.map((stat) => (
            <StatCard
              key={stat.id}
              label={stat.label}
              value={stat.value}
              helperText={stat.helperText}
              icon={STAT_ICON_MAP[stat.id]}
            />
          ))}
        </div>
      </section>

      {/* Compact Event Information + Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="border border-border ring-0 lg:col-span-2">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-medium">
              <FileSpreadsheet className="size-4 text-accent" />
              Event Information
            </CardTitle>
            <CardDescription>
              Configured sources and operational format.
            </CardDescription>
          </CardHeader>

          <Separator />

          <CardContent className="pt-4">
            <dl className="divide-y divide-border">
              {EVENT_INFORMATION.map((item) => (
                <div
                  key={item.label}
                  className="flex flex-col gap-0.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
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
          </CardContent>
        </Card>

        <Card className="border border-border ring-0 lg:col-span-3">
          <CardHeader className="pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-medium">
              <Clock className="size-4 text-accent" />
              Recent Activity
            </CardTitle>
            <CardDescription>
              Mock event administration log entries.
            </CardDescription>
          </CardHeader>

          <Separator />

          <CardContent className="pt-4">
            <ul className="divide-y divide-border">
              {MOCK_RECENT_ACTIVITY.map((entry) => (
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
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
