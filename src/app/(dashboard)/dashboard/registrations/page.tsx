import { RegistrationsView } from "@/components/dashboard/registrations-view";
import { MOCK_REGISTRATIONS } from "@/lib/mock-data";

export default function RegistrationsPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Student Registrations
        </h2>
        <p className="text-sm text-muted-foreground">
          Read-only view of ECLIPSE — Freshers&apos; Night registration entries
          and QR email delivery statuses.
        </p>
      </div>

      <RegistrationsView records={MOCK_REGISTRATIONS} />
    </div>
  );
}
