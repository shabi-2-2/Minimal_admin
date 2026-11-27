import { CheckInsView } from "@/components/dashboard/check-ins-view";

export default function CheckInsPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Event Check-ins
        </h2>
        <p className="text-sm text-muted-foreground">
          Live gate check-in timestamps and statuses from{" "}
          <code className="font-mono text-xs">Event_Checkins</code>.
        </p>
      </div>

      <CheckInsView />
    </div>
  );
}
