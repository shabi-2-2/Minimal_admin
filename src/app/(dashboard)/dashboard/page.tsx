import { Layers } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function DashboardPage() {
  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-accent">
          Workspace
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Operations Dashboard
        </h1>
        <p className="text-sm text-muted-foreground">
          ECLIPSE — Freshers&apos; Night administrative workspace foundation.
        </p>
      </div>

      <Card className="border border-border ring-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-medium">
            <Layers className="size-4 text-accent" />
            Phase 1 Initialization Complete
          </CardTitle>
          <CardDescription>
            Core routing, light theme tokens, UI primitives, and server
            architecture are configured. Event modules and authentication will be
            added in subsequent phases.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Ready for Phase 2 authentication integration.
        </CardContent>
      </Card>
    </div>
  );
}
