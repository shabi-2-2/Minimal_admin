import { QrScannerView } from "@/components/dashboard/qr-scanner-view";

export default function ScannerPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">
          Entry QR Scanner
        </h2>
        <p className="text-sm text-muted-foreground">
          Verify student QR entry passes against{" "}
          <code className="font-mono text-xs">First_Year_URNs</code> and mark
          check-ins in <code className="font-mono text-xs">Final List</code>.
        </p>
      </div>

      <QrScannerView />
    </div>
  );
}
