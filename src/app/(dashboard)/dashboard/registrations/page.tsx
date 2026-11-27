import { RegistrationsView } from "@/components/dashboard/registrations-view";

export default function RegistrationsPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Student Registrations
        </h2>
        <p className="text-sm text-muted-foreground">
          Read-only view of verified registrations from the{" "}
          <code className="font-mono text-xs">Final List</code> tab in Google
          Sheets.
        </p>
      </div>

      <RegistrationsView />
    </div>
  );
}
