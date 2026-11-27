"use client";

import { FileSpreadsheet, Info, Upload } from "lucide-react";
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

export function CsvUpload() {
  return (
    <Card className="border border-border ring-0">
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-medium">
              <Upload className="size-4 text-accent" />
              CSV Attendance Import
            </CardTitle>
            <CardDescription>
              Direct CSV upload and Google Sheets synchronization will be
              enabled in Phase 4.
            </CardDescription>
          </div>
          <Badge
            variant="outline"
            className="border-border bg-background text-xs font-normal text-muted-foreground"
          >
            Coming in Phase 4
          </Badge>
        </div>
      </CardHeader>

      <Separator />

      <CardContent className="space-y-4 pt-5">
        <div className="flex items-start gap-3 rounded-lg border border-border bg-background/70 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0 text-accent" />
          <p>
            Phase 3 provides read-only viewing of{" "}
            <code className="font-mono">Teacher_Attendance</code> records. CSV
            parsing, URN deduplication, and write imports are disabled until
            Phase 4.
          </p>
        </div>

        <div
          aria-disabled="true"
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/40 px-6 py-8 text-center opacity-70"
        >
          <span className="mb-3 flex size-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground">
            <FileSpreadsheet className="size-4" />
          </span>
          <p className="text-sm font-medium text-foreground">
            CSV import is disabled in Phase 3
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Accepts <span className="font-mono">.csv</span> files once Phase 4
            writes are enabled.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled
            className="mt-4"
          >
            Browse files (Phase 4)
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
