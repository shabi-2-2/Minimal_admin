import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface StatCardProps {
  label: string;
  value: number | string;
  helperText: string;
  icon: LucideIcon;
}

export function StatCard({
  label,
  value,
  helperText,
  icon: Icon,
}: StatCardProps) {
  return (
    <Card className="border border-border py-5 ring-0">
      <CardContent className="space-y-3 px-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
            {label}
          </p>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-accent">
            <Icon className="size-4" />
          </span>
        </div>
        <div className="space-y-1">
          <p className="text-3xl font-semibold tracking-tight text-foreground tabular-nums">
            {value}
          </p>
          <p className="text-xs text-muted-foreground">{helperText}</p>
        </div>
      </CardContent>
    </Card>
  );
}
