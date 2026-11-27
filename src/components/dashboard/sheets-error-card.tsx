"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface SheetsErrorCardProps {
  title?: string;
  message: string;
  onRetry: () => void;
  isRetrying?: boolean;
}

export function SheetsErrorCard({
  title = "Unable to load Google Sheets data",
  message,
  onRetry,
  isRetrying = false,
}: SheetsErrorCardProps) {
  return (
    <Card className="border border-destructive/30 bg-card py-6 ring-0">
      <CardContent className="flex flex-col items-start justify-between gap-4 px-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border border-destructive/30 bg-destructive/5 text-destructive">
            <AlertCircle className="size-4" />
          </span>
          <div className="space-y-1">
            <p className="text-sm font-medium text-foreground">{title}</p>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {message}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          disabled={isRetrying}
          className="shrink-0 gap-1.5"
        >
          <RefreshCw
            className={isRetrying ? "size-3.5 animate-spin" : "size-3.5"}
          />
          {isRetrying ? "Retrying..." : "Retry"}
        </Button>
      </CardContent>
    </Card>
  );
}
