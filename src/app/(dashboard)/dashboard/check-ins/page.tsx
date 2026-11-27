import { CheckInsView } from "@/components/dashboard/check-ins-view";
import { MOCK_CHECK_INS } from "@/lib/mock-data";

export default function CheckInsPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Event Check-ins
        </h2>
        <p className="text-sm text-muted-foreground">
          Review mock gate check-in timestamps and entry verification statuses
          for ECLIPSE — Freshers&apos; Night.
        </p>
      </div>

      <CheckInsView records={MOCK_CHECK_INS} />
    </div>
  );
}
