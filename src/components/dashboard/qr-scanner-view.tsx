"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BrowserCodeReader, BrowserQRCodeReader, type IScannerControls } from "@zxing/browser";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Loader2,
  QrCode,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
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
import type { CheckInApiResponse } from "@/lib/google-sheets/types";
import { parseQrPayloadText } from "@/lib/validators";

type ScannerOutcome =
  | {
      kind: "approved";
      name: string;
      urn: string;
      checkInTime: string;
      message: string;
    }
  | {
      kind: "already_checked_in";
      name: string;
      urn: string;
      checkInTime: string;
      message: string;
    }
  | {
      kind: "not_eligible";
      name: string;
      urn: string;
      message: string;
    }
  | {
      kind: "error";
      badgeLabel: string;
      name?: string;
      registeredName?: string;
      urn?: string;
      message: string;
    };

function mapCameraErrorMessage(error: unknown): string {
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "Camera access requires HTTPS (or localhost). Open this dashboard over HTTPS to use the QR scanner.";
  }

  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "PermissionDeniedError") {
      return "Camera permission was denied. Allow camera access in your browser settings and try again.";
    }
    if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
      return "No camera device was detected on this device.";
    }
    if (error.name === "NotReadableError" || error.name === "TrackStartError") {
      return "Camera is currently in use by another application or browser tab.";
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Unable to start camera preview. Check browser permissions and try again.";
}

export function QrScannerView() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const isProcessingRef = useRef(false);
  const isPausedForResultRef = useRef(false);

  const [isScanning, setIsScanning] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<ScannerOutcome | null>(null);

  const stopCamera = useCallback(() => {
    try {
      controlsRef.current?.stop();
    } catch {
      // Ignore stop errors during cleanup.
    }
    controlsRef.current = null;

    try {
      BrowserCodeReader.releaseAllStreams();
    } catch {
      // Ignore stream cleanup errors.
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setIsScanning(false);
    setIsStarting(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handleDecodedQr = useCallback(
    async (rawText: string) => {
      if (isProcessingRef.current || isPausedForResultRef.current) {
        return;
      }

      isProcessingRef.current = true;
      isPausedForResultRef.current = true;
      setIsProcessing(true);

      const parsed = parseQrPayloadText(rawText);
      if (!parsed.ok) {
        setOutcome({
          kind: "error",
          badgeLabel: "INVALID QR FORMAT",
          message: parsed.error,
        });
        isProcessingRef.current = false;
        setIsProcessing(false);
        return;
      }

      try {
        const response = await fetch("/api/check-ins", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "same-origin",
          cache: "no-store",
          body: JSON.stringify(parsed.data),
        });

        if (response.status === 401) {
          stopCamera();
          router.replace("/login");
          router.refresh();
          return;
        }

        const payload = (await response
          .json()
          .catch(() => null)) as CheckInApiResponse | null;

        if (!payload) {
          setOutcome({
            kind: "error",
            badgeLabel: "SERVER ERROR",
            name: parsed.data.name,
            urn: parsed.data.urn,
            message: "Received an unreadable response from the check-in server.",
          });
          return;
        }

        if (response.ok && payload.ok && payload.code === "ENTRY_APPROVED") {
          setOutcome({
            kind: "approved",
            name: payload.data?.name ?? parsed.data.name,
            urn: payload.data?.urn ?? parsed.data.urn,
            checkInTime: payload.data?.checkInTime ?? "Recorded",
            message: payload.message,
          });
          return;
        }

        if (payload.code === "ALREADY_CHECKED_IN") {
          setOutcome({
            kind: "already_checked_in",
            name: payload.data?.name ?? parsed.data.name,
            urn: payload.data?.urn ?? parsed.data.urn,
            checkInTime: payload.data?.checkInTime ?? "Recorded previously",
            message: payload.message,
          });
          return;
        }

        if (payload.code === "NOT_ELIGIBLE") {
          setOutcome({
            kind: "not_eligible",
            name: payload.data?.name ?? parsed.data.name,
            urn: payload.data?.urn ?? parsed.data.urn,
            message:
              "URN was not found in the First_Year_URNs eligibility sheet.",
          });
          return;
        }

        if (payload.code === "NAME_MISMATCH") {
          setOutcome({
            kind: "error",
            badgeLabel: "NAME MISMATCH",
            name: payload.data?.name ?? parsed.data.name,
            registeredName: payload.data?.registeredName,
            urn: payload.data?.urn ?? parsed.data.urn,
            message: payload.message,
          });
          return;
        }

        if (payload.code === "REGISTRATION_NOT_FOUND") {
          setOutcome({
            kind: "error",
            badgeLabel: "MISSING REGISTRATION",
            name: payload.data?.name ?? parsed.data.name,
            urn: payload.data?.urn ?? parsed.data.urn,
            message: payload.message,
          });
          return;
        }

        setOutcome({
          kind: "error",
          badgeLabel:
            payload.code === "INVALID_QR_PAYLOAD"
              ? "INVALID QR PAYLOAD"
              : "CHECK-IN FAILED",
          name: parsed.data.name,
          urn: parsed.data.urn,
          message: payload.message || "Unable to verify QR check-in.",
        });
      } catch {
        setOutcome({
          kind: "error",
          badgeLabel: "NETWORK ERROR",
          name: parsed.data.name,
          urn: parsed.data.urn,
          message:
            "Network error while contacting the check-in server. Entry was not recorded.",
        });
      } finally {
        isProcessingRef.current = false;
        setIsProcessing(false);
      }
    },
    [router, stopCamera]
  );

  async function startScanner() {
    if (isScanning || isStarting) {
      return;
    }

    setCameraError(null);
    setOutcome(null);
    isPausedForResultRef.current = false;
    isProcessingRef.current = false;

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setCameraError(
        "Camera access requires HTTPS (or localhost). Open this dashboard over HTTPS to enable scanning."
      );
      return;
    }

    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== "function"
    ) {
      setCameraError(
        "Camera API is not supported in this browser. Try Chrome, Safari, or Firefox over HTTPS."
      );
      return;
    }

    if (!videoRef.current) {
      return;
    }

    setIsStarting(true);

    try {
      const reader = new BrowserQRCodeReader();
      const onDecode = (result: { getText(): string } | undefined) => {
        if (!result) {
          return;
        }
        void handleDecodedQr(result.getText());
      };

      let controls: IScannerControls;
      try {
        controls = await reader.decodeFromConstraints(
          {
            audio: false,
            video: { facingMode: { ideal: "environment" } },
          },
          videoRef.current,
          onDecode
        );
      } catch (err) {
        if (err instanceof DOMException && err.name === "OverconstrainedError") {
          controls = await reader.decodeFromVideoDevice(
            undefined,
            videoRef.current,
            onDecode
          );
        } else {
          throw err;
        }
      }

      controlsRef.current = controls;
      setIsScanning(true);
    } catch (error) {
      stopCamera();
      setCameraError(mapCameraErrorMessage(error));
    } finally {
      setIsStarting(false);
    }
  }

  function handleScanNext() {
    setOutcome(null);
    isPausedForResultRef.current = false;
    isProcessingRef.current = false;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Camera preview & controls */}
      <Card className="border border-border ring-0 lg:col-span-7">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base font-medium">
                <QrCode className="size-4 text-accent" />
                Gate Entry Camera
              </CardTitle>
              <CardDescription>
                Point the camera at the student&apos;s ECLIPSE QR entry pass.
              </CardDescription>
            </div>
            <Badge
              variant="outline"
              className={
                isScanning
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-border bg-background text-muted-foreground"
              }
            >
              {isScanning ? "Camera Active" : "Standby"}
            </Badge>
          </div>
        </CardHeader>

        <Separator />

        <CardContent className="space-y-4 pt-5">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-foreground/95">
            <video
              ref={videoRef}
              muted
              playsInline
              className="h-full w-full object-cover"
            />

            {!isScanning && !isStarting ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/95 px-6 text-center">
                <span className="flex size-12 items-center justify-center rounded-full border border-border bg-card text-accent">
                  <Camera className="size-5" />
                </span>
                <p className="text-sm font-medium text-foreground">
                  Camera preview is off
                </p>
                <p className="max-w-xs text-xs text-muted-foreground">
                  Click Start Scanner to request camera permission and begin
                  reading QR passes.
                </p>
              </div>
            ) : null}

            {isScanning && !outcome && !isProcessing ? (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 flex items-center justify-center"
              >
                <div className="size-48 rounded-2xl border-2 border-accent/80 shadow-[0_0_0_9999px_rgba(23,23,23,0.35)] sm:size-56" />
              </div>
            ) : null}

            {isProcessing ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-foreground/60 text-card backdrop-blur-xs">
                <Loader2 className="size-6 animate-spin text-accent" />
                <p className="text-xs font-medium tracking-wide">
                  Verifying with Final List...
                </p>
              </div>
            ) : null}
          </div>

          {cameraError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive"
            >
              <CameraOff className="mt-0.5 size-4 shrink-0" />
              <span>{cameraError}</span>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            {!isScanning ? (
              <Button
                type="button"
                onClick={() => void startScanner()}
                disabled={isStarting}
                className="h-10 gap-2 px-4"
              >
                {isStarting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Camera className="size-4" />
                )}
                {isStarting ? "Starting camera..." : "Start Scanner"}
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                onClick={stopCamera}
                className="h-10 gap-2 px-4"
              >
                <CameraOff className="size-4" />
                Stop Scanner
              </Button>
            )}

            {outcome && isScanning ? (
              <Button
                type="button"
                variant="secondary"
                onClick={handleScanNext}
                disabled={isProcessing}
                className="h-10 gap-2 px-4"
              >
                <RotateCcw className="size-4" />
                Scan Next Student
              </Button>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Verification result panel */}
      <Card className="border border-border ring-0 lg:col-span-5">
        <CardHeader className="pb-4">
          <CardTitle className="text-base font-medium">
            Verification Result
          </CardTitle>
          <CardDescription>
            Server-verified against <code className="font-mono text-xs">First_Year_URNs</code>{" "}
            and <code className="font-mono text-xs">Final List</code>.
          </CardDescription>
        </CardHeader>

        <Separator />

        <CardContent className="pt-5">
          {!outcome ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background/50 px-6 py-12 text-center">
              <QrCode className="mb-3 size-6 text-muted-foreground" />
              <p className="text-sm font-medium text-foreground">
                Ready for next scan
              </p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">
                Hold a student&apos;s QR code inside the frame. Entry is
                approved only after the spreadsheet row is updated.
              </p>
            </div>
          ) : outcome.kind === "approved" ? (
            <div
              role="status"
              className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge
                  variant="outline"
                  className="border-emerald-300 bg-emerald-100 text-emerald-900"
                >
                  ENTRY APPROVED
                </Badge>
                <CheckCircle2 className="size-5 text-emerald-700" />
              </div>

              <dl className="space-y-2.5 text-sm">
                <div>
                  <dt className="text-xs text-emerald-900/70">Student Name</dt>
                  <dd className="font-semibold text-foreground">
                    {outcome.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-emerald-900/70">URN</dt>
                  <dd className="font-mono text-xs font-medium text-foreground">
                    {outcome.urn}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-emerald-900/70">
                    Check-in Timestamp
                  </dt>
                  <dd className="font-mono text-xs text-foreground">
                    {outcome.checkInTime}
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-emerald-900">{outcome.message}</p>

              <Button
                type="button"
                onClick={handleScanNext}
                className="h-9 w-full gap-2"
              >
                <RotateCcw className="size-3.5" />
                Scan Next Student
              </Button>
            </div>
          ) : outcome.kind === "already_checked_in" ? (
            <div
              role="status"
              className="space-y-4 rounded-xl border border-amber-200 bg-amber-50/70 p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge
                  variant="outline"
                  className="border-amber-300 bg-amber-100 text-amber-900"
                >
                  ALREADY CHECKED IN
                </Badge>
                <AlertTriangle className="size-5 text-amber-700" />
              </div>

              <dl className="space-y-2.5 text-sm">
                <div>
                  <dt className="text-xs text-amber-900/70">Student Name</dt>
                  <dd className="font-semibold text-foreground">
                    {outcome.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-amber-900/70">URN</dt>
                  <dd className="font-mono text-xs font-medium text-foreground">
                    {outcome.urn}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-amber-900/70">
                    Original Check-in Timestamp
                  </dt>
                  <dd className="font-mono text-xs text-foreground">
                    {outcome.checkInTime}
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-amber-900">
                Entry was already recorded. Duplicate check-in was blocked.
              </p>

              <Button
                type="button"
                variant="outline"
                onClick={handleScanNext}
                className="h-9 w-full gap-2 bg-card"
              >
                <RotateCcw className="size-3.5" />
                Scan Next Student
              </Button>
            </div>
          ) : outcome.kind === "not_eligible" ? (
            <div
              role="alert"
              className="space-y-4 rounded-xl border border-red-200 bg-red-50/70 p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge
                  variant="outline"
                  className="border-red-300 bg-red-100 text-red-900"
                >
                  NOT ELIGIBLE
                </Badge>
                <ShieldAlert className="size-5 text-red-700" />
              </div>

              <dl className="space-y-2.5 text-sm">
                <div>
                  <dt className="text-xs text-red-900/70">Scanned Name</dt>
                  <dd className="font-semibold text-foreground">
                    {outcome.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-red-900/70">URN</dt>
                  <dd className="font-mono text-xs font-medium text-foreground">
                    {outcome.urn}
                  </dd>
                </div>
              </dl>

              <p className="text-xs text-red-900">{outcome.message}</p>

              <Button
                type="button"
                variant="outline"
                onClick={handleScanNext}
                className="h-9 w-full gap-2 bg-card"
              >
                <RotateCcw className="size-3.5" />
                Scan Next Student
              </Button>
            </div>
          ) : (
            <div
              role="alert"
              className="space-y-4 rounded-xl border border-red-200 bg-red-50/70 p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge
                  variant="outline"
                  className="border-red-300 bg-red-100 text-red-900"
                >
                  {outcome.badgeLabel}
                </Badge>
                <XCircle className="size-5 text-red-700" />
              </div>

              {outcome.name || outcome.urn ? (
                <dl className="space-y-2 text-sm">
                  {outcome.name ? (
                    <div>
                      <dt className="text-xs text-red-900/70">Scanned Name</dt>
                      <dd className="font-semibold text-foreground">
                        {outcome.name}
                      </dd>
                    </div>
                  ) : null}
                  {outcome.registeredName ? (
                    <div>
                      <dt className="text-xs text-red-900/70">
                        Registered Name
                      </dt>
                      <dd className="font-medium text-foreground">
                        {outcome.registeredName}
                      </dd>
                    </div>
                  ) : null}
                  {outcome.urn ? (
                    <div>
                      <dt className="text-xs text-red-900/70">URN</dt>
                      <dd className="font-mono text-xs font-medium text-foreground">
                        {outcome.urn}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              ) : null}

              <p className="text-xs text-red-900">{outcome.message}</p>

              <Button
                type="button"
                variant="outline"
                onClick={handleScanNext}
                className="h-9 w-full gap-2 bg-card"
              >
                <RotateCcw className="size-3.5" />
                Scan Next Student
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
