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
          ECLIPSE — Freshers&apos; Night authenticated administrative workspace.
        </p>
      </div>

      <Card className="border border-border ring-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base font-medium">
            <Layers className="size-4 text-accent" />
            Authentication Active
          </CardTitle>
          <CardDescription>
            Session protection is active. Dashboard operational modules will be
            implemented in the next phases.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Signed in and verified via server-side session checks.
        </CardContent>
      </Card>
    </div>
  );
}
