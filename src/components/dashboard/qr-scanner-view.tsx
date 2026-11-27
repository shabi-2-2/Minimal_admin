"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { useRouter } from "next/navigation";
import { BrowserCodeReader, BrowserQRCodeReader } from "@zxing/browser";
import {
  BarcodeFormat,
  ChecksumException,
  DecodeHintType,
  FormatException,
  NotFoundException,
} from "@zxing/library";
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  ImageUp,
  Loader2,
  QrCode,
  RotateCcw,
  ShieldAlert,
  Wrench,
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

const IS_DEV = process.env.NODE_ENV === "development";
const SCAN_INTERVAL_MS = 150;
const VIDEO_READY_TIMEOUT_MS = 6000;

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

interface DevDiagnosticsState {
  cameraInitialized: boolean;
  selectedCameraLabel: string;
  videoPlaybackActive: boolean;
  videoDimensions: string;
  scannerInitialized: boolean;
  decodeAttempts: number;
  lastDecodeError: string;
  lastDecodedRawText: string;
  failureCategory: string;
}

const INITIAL_DIAGNOSTICS: DevDiagnosticsState = {
  cameraInitialized: false,
  selectedCameraLabel: "None",
  videoPlaybackActive: false,
  videoDimensions: "0x0",
  scannerInitialized: false,
  decodeAttempts: 0,
  lastDecodeError: "None",
  lastDecodedRawText: "None",
  failureCategory: "None",
};

function createConfiguredQrReader(): BrowserQRCodeReader {
  const hints = new Map<DecodeHintType, unknown>();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.QR_CODE]);
  hints.set(DecodeHintType.TRY_HARDER, true);

  return new BrowserQRCodeReader(hints, {
    delayBetweenScanAttempts: SCAN_INTERVAL_MS,
    delayBetweenScanSuccess: 500,
  });
}

function mapCameraErrorMessage(error: unknown): string {
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "Camera access requires HTTPS (or localhost). Open this dashboard over HTTPS to use the QR scanner.";
  }

  if (error instanceof DOMException) {
    if (
      error.name === "NotAllowedError" ||
      error.name === "PermissionDeniedError"
    ) {
      return "Camera permission was denied. Allow camera access in your browser settings and try again.";
    }
    if (
      error.name === "NotFoundError" ||
      error.name === "DevicesNotFoundError"
    ) {
      return "No camera device was detected on this device.";
    }
    if (
      error.name === "NotReadableError" ||
      error.name === "TrackStartError"
    ) {
      return "Camera is currently in use by another application or browser tab.";
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "Unable to start camera preview. Check browser permissions and try again.";
}

function pickPreferredCameraId(
  devices: readonly MediaDeviceInfo[]
): string | undefined {
  const rear = devices.find((device) =>
    /back|rear|environment|wide/i.test(device.label)
  );
  return rear?.deviceId ?? devices[0]?.deviceId;
}

async function waitForVideoReady(video: HTMLVideoElement): Promise<void> {
  if (
    video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
    video.videoWidth > 0 &&
    video.videoHeight > 0
  ) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      video.removeEventListener("loadeddata", checkReady);
      video.removeEventListener("canplay", checkReady);
      video.removeEventListener("playing", checkReady);
      clearInterval(pollId);
      clearTimeout(timeoutId);
    };

    const checkReady = () => {
      if (
        !settled &&
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        settled = true;
        cleanup();
        resolve();
      }
    };

    const pollId = setInterval(checkReady, 50);
    const timeoutId = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        reject(
          new Error(
            "Video stream opened, but video frames did not start rendering in time."
          )
        );
      }
    }, VIDEO_READY_TIMEOUT_MS);

    video.addEventListener("loadeddata", checkReady);
    video.addEventListener("canplay", checkReady);
    video.addEventListener("playing", checkReady);
  });
}

function formatZxingError(error: unknown): string {
  if (error instanceof NotFoundException) {
    return "NotFoundException (QR not detected in frame)";
  }
  if (error instanceof ChecksumException) {
    return "ChecksumException (QR found, checksum failed)";
  }
  if (error instanceof FormatException) {
    return "FormatException (QR found, format decode failed)";
  }
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }
  return "Unknown decode error";
}

function classifyRawQrFailure(rawText: string): {
  category: string;
  badgeLabel: string;
  message: string;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return {
      category: "QR detected, empty payload",
      badgeLabel: "INVALID QR FORMAT",
      message: "QR code is empty.",
    };
  }

  try {
    const parsedJson = JSON.parse(trimmed) as unknown;
    if (
      typeof parsedJson !== "object" ||
      parsedJson === null ||
      Array.isArray(parsedJson)
    ) {
      return {
        category: "QR decoded, invalid JSON structure",
        badgeLabel: "INVALID QR PAYLOAD",
        message: "Unexpected QR payload structure. Expected a JSON object.",
      };
    }
  } catch {
    return {
      category: "QR detected, invalid JSON",
      badgeLabel: "INVALID QR FORMAT",
      message:
        "Invalid QR format. Expected a JSON payload containing name and URN.",
    };
  }

  return {
    category: "QR decoded, payload validation failed",
    badgeLabel: "INVALID QR PAYLOAD",
    message: "QR payload must contain non-empty name and URN fields.",
  };
}

function decodeQrFromImageElement(
  reader: BrowserQRCodeReader,
  image: HTMLImageElement
): string {
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (width <= 0 || height <= 0) {
    throw new Error("Uploaded image has invalid dimensions.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    throw new Error("Unable to initialize 2D canvas for QR image decoding.");
  }
  ctx.drawImage(image, 0, 0, width, height);

  try {
    return reader.decodeFromCanvas(canvas).getText();
  } catch {
    // Retry with a white quiet-zone border in case the uploaded QR has tight edges.
    const pad = Math.max(24, Math.round(Math.min(width, height) * 0.1));
    const paddedCanvas = document.createElement("canvas");
    paddedCanvas.width = width + pad * 2;
    paddedCanvas.height = height + pad * 2;
    const paddedCtx = paddedCanvas.getContext("2d", {
      willReadFrequently: true,
    });
    if (!paddedCtx) {
      throw new NotFoundException();
    }
    paddedCtx.fillStyle = "#FFFFFF";
    paddedCtx.fillRect(0, 0, paddedCanvas.width, paddedCanvas.height);
    paddedCtx.drawImage(image, pad, pad, width, height);
    return reader.decodeFromCanvas(paddedCanvas).getText();
  }
}

export function QrScannerView() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const readerRef = useRef<BrowserQRCodeReader | null>(null);

  const isScanningRef = useRef(false);
  const isProcessingRef = useRef(false);
  const isPausedForResultRef = useRef(false);
  const decodeAttemptsRef = useRef(0);

  const [isScanning, setIsScanning] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<ScannerOutcome | null>(null);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [diagnostics, setDiagnostics] =
    useState<DevDiagnosticsState>(INITIAL_DIAGNOSTICS);

  const devImageInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = useCallback(() => {
    isScanningRef.current = false;

    if (scanTimerRef.current !== null) {
      clearTimeout(scanTimerRef.current);
      scanTimerRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    try {
      BrowserCodeReader.releaseAllStreams();
    } catch {
      // Ignore cleanup errors.
    }

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }

    captureCanvasRef.current = null;
    setIsScanning(false);
    setIsStarting(false);

    if (IS_DEV) {
      setDiagnostics((prev) => ({
        ...prev,
        videoPlaybackActive: false,
        scannerInitialized: false,
      }));
    }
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

      if (IS_DEV) {
        setDiagnostics((prev) => ({
          ...prev,
          lastDecodedRawText: rawText.slice(0, 300),
          lastDecodeError: "None",
          failureCategory: "None",
        }));
      }

      const parsed = parseQrPayloadText(rawText);
      if (!parsed.ok) {
        const failure = classifyRawQrFailure(rawText);
        if (IS_DEV) {
          setDiagnostics((prev) => ({
            ...prev,
            failureCategory: failure.category,
          }));
        }
        setOutcome({
          kind: "error",
          badgeLabel: failure.badgeLabel,
          message: parsed.error || failure.message,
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
            message:
              "Received an unreadable response from the check-in server.",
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

  const scheduleNextFrameScan = useCallback(() => {
    if (!isScanningRef.current) {
      return;
    }

    scanTimerRef.current = setTimeout(() => {
      if (!isScanningRef.current) {
        return;
      }

      const video = videoRef.current;
      const reader = readerRef.current;

      if (
        !video ||
        !reader ||
        isProcessingRef.current ||
        isPausedForResultRef.current ||
        video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA ||
        video.videoWidth === 0 ||
        video.videoHeight === 0 ||
        video.paused
      ) {
        scheduleNextFrameScan();
        return;
      }

      let canvas = captureCanvasRef.current;
      if (!canvas) {
        canvas = document.createElement("canvas");
        captureCanvasRef.current = canvas;
      }

      if (
        canvas.width !== video.videoWidth ||
        canvas.height !== video.videoHeight
      ) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
      }

      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) {
        scheduleNextFrameScan();
        return;
      }

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      decodeAttemptsRef.current += 1;
      const attemptCount = decodeAttemptsRef.current;

      try {
        const result = reader.decodeFromCanvas(canvas);
        const text = result.getText();
        void handleDecodedQr(text);
      } catch (error) {
        if (IS_DEV) {
          setDiagnostics((prev) => ({
            ...prev,
            decodeAttempts: attemptCount,
            videoDimensions: `${video.videoWidth}x${video.videoHeight}`,
            videoPlaybackActive: !video.paused && video.videoWidth > 0,
            lastDecodeError: formatZxingError(error),
            failureCategory:
              error instanceof NotFoundException
                ? "QR not detected"
                : "Decoder error",
          }));
        }
      }

      scheduleNextFrameScan();
    }, SCAN_INTERVAL_MS);
  }, [handleDecodedQr]);

  const startScanner = useCallback(
    async (explicitDeviceId?: string) => {
      if (isStarting) {
        return;
      }

      stopCamera();
      setCameraError(null);
      setOutcome(null);
      isPausedForResultRef.current = false;
      isProcessingRef.current = false;
      decodeAttemptsRef.current = 0;

      if (typeof window !== "undefined" && !window.isSecureContext) {
        const msg =
          "Camera access requires HTTPS (or localhost). Open this dashboard over HTTPS to enable scanning.";
        setCameraError(msg);
        if (IS_DEV) {
          setDiagnostics((prev) => ({
            ...prev,
            failureCategory: "Camera initialization error (HTTPS required)",
          }));
        }
        return;
      }

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        const msg =
          "Camera API is not supported in this browser. Try Chrome, Safari, or Firefox over HTTPS.";
        setCameraError(msg);
        if (IS_DEV) {
          setDiagnostics((prev) => ({
            ...prev,
            failureCategory: "Camera initialization error (API unsupported)",
          }));
        }
        return;
      }

      const video = videoRef.current;
      if (!video) {
        return;
      }

      setIsStarting(true);

      try {
        const preferredId = explicitDeviceId || selectedDeviceId;
        const videoConstraints: MediaTrackConstraints = preferredId
          ? {
              deviceId: { exact: preferredId },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            }
          : {
              facingMode: { ideal: "environment" },
              width: { ideal: 1280 },
              height: { ideal: 720 },
            };

        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: videoConstraints,
          });
        } catch (constraintErr) {
          if (
            constraintErr instanceof DOMException &&
            (constraintErr.name === "OverconstrainedError" ||
              constraintErr.name === "ConstraintNotSatisfiedError")
          ) {
            stream = await navigator.mediaDevices.getUserMedia({
              audio: false,
              video: preferredId ? { deviceId: preferredId } : true,
            });
          } else {
            throw constraintErr;
          }
        }

        streamRef.current = stream;

        // Enumerate cameras once permission is granted so labels are available.
        let activeLabel =
          stream.getVideoTracks()[0]?.label || "Default Camera";
        const activeDeviceIdFromTrack =
          stream.getVideoTracks()[0]?.getSettings().deviceId ?? "";

        try {
          const availableDevices = await BrowserCodeReader.listVideoInputDevices();
          setCameras(availableDevices);

          if (!preferredId && availableDevices.length > 0) {
            const preferredRearId = pickPreferredCameraId(availableDevices);
            if (
              preferredRearId &&
              activeDeviceIdFromTrack &&
              preferredRearId !== activeDeviceIdFromTrack &&
              /back|rear|environment/i.test(
                availableDevices.find((d) => d.deviceId === preferredRearId)
                  ?.label ?? ""
              )
            ) {
              // Switch to detected rear-facing camera when browser picked front camera first.
              stream.getTracks().forEach((track) => track.stop());
              stream = await navigator.mediaDevices.getUserMedia({
                audio: false,
                video: {
                  deviceId: { exact: preferredRearId },
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                },
              });
              streamRef.current = stream;
              activeLabel =
                stream.getVideoTracks()[0]?.label || activeLabel;
            }
          }

          const finalTrackDeviceId =
            stream.getVideoTracks()[0]?.getSettings().deviceId ??
            preferredId ??
            "";
          if (finalTrackDeviceId) {
            setSelectedDeviceId(finalTrackDeviceId);
          }
        } catch {
          // Ignore enumeration failure if stream is already working.
        }

        if (IS_DEV) {
          setDiagnostics({
            cameraInitialized: true,
            selectedCameraLabel: activeLabel,
            videoPlaybackActive: false,
            videoDimensions: "0x0",
            scannerInitialized: false,
            decodeAttempts: 0,
            lastDecodeError: "None",
            lastDecodedRawText: "None",
            failureCategory: "None",
          });
        }

        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;
        video.autoplay = true;

        try {
          await video.play();
          await waitForVideoReady(video);
        } catch (playbackErr) {
          stopCamera();
          const msg =
            playbackErr instanceof Error
              ? playbackErr.message
              : "Video playback failed to start.";
          setCameraError(msg);
          if (IS_DEV) {
            setDiagnostics((prev) => ({
              ...prev,
              videoPlaybackActive: false,
              failureCategory: "Video playback error",
            }));
          }
          return;
        }

        if (!readerRef.current) {
          readerRef.current = createConfiguredQrReader();
        }

        isScanningRef.current = true;
        setIsScanning(true);

        if (IS_DEV) {
          setDiagnostics((prev) => ({
            ...prev,
            cameraInitialized: true,
            selectedCameraLabel: activeLabel,
            videoPlaybackActive: true,
            videoDimensions: `${video.videoWidth}x${video.videoHeight}`,
            scannerInitialized: true,
            failureCategory: "None",
          }));
        }

        scheduleNextFrameScan();
      } catch (error) {
        stopCamera();
        setCameraError(mapCameraErrorMessage(error));
        if (IS_DEV) {
          setDiagnostics((prev) => ({
            ...prev,
            cameraInitialized: false,
            failureCategory: "Camera initialization error",
          }));
        }
      } finally {
        setIsStarting(false);
      }
    },
    [isStarting, scheduleNextFrameScan, selectedDeviceId, stopCamera]
  );

  function handleCameraSelectionChange(event: ChangeEvent<HTMLSelectElement>) {
    const nextDeviceId = event.target.value;
    setSelectedDeviceId(nextDeviceId);
    if (isScanning) {
      void startScanner(nextDeviceId);
    }
  }

  function handleScanNext() {
    setOutcome(null);
    isPausedForResultRef.current = false;
    isProcessingRef.current = false;
  }

  async function handleDevImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }

    setOutcome(null);
    isPausedForResultRef.current = false;
    isProcessingRef.current = false;

    const objectUrl = URL.createObjectURL(file);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("Failed to load QR image file."));
        img.src = objectUrl;
      });

      if (!readerRef.current) {
        readerRef.current = createConfiguredQrReader();
      }

      decodeAttemptsRef.current += 1;
      const attemptCount = decodeAttemptsRef.current;

      const decodedText = decodeQrFromImageElement(readerRef.current, img);
      if (IS_DEV) {
        setDiagnostics((prev) => ({
          ...prev,
          scannerInitialized: true,
          decodeAttempts: attemptCount,
          lastDecodeError: "None",
          lastDecodedRawText: decodedText.slice(0, 300),
          failureCategory: "None",
        }));
      }

      await handleDecodedQr(decodedText);
    } catch (error) {
      if (IS_DEV) {
        setDiagnostics((prev) => ({
          ...prev,
          scannerInitialized: true,
          decodeAttempts: decodeAttemptsRef.current,
          lastDecodeError: formatZxingError(error),
          failureCategory: "QR not detected in uploaded image",
        }));
      }
      setOutcome({
        kind: "error",
        badgeLabel: "QR NOT DETECTED",
        message:
          "Could not detect a QR code in the uploaded image. Ensure the QR image has clear contrast.",
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  return (
    <div className="space-y-6">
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
            {cameras.length > 1 ? (
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                <label
                  htmlFor="camera-device-select"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Camera Device
                </label>
                <select
                  id="camera-device-select"
                  value={selectedDeviceId}
                  onChange={handleCameraSelectionChange}
                  disabled={isStarting}
                  className="h-9 w-full rounded-lg border border-border bg-background px-2.5 text-xs text-foreground outline-none focus:border-accent sm:max-w-xs"
                >
                  {cameras.map((device, index) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label || `Camera ${index + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-foreground/95">
              <video
                ref={videoRef}
                autoPlay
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
              Server-verified against{" "}
              <code className="font-mono text-xs">First_Year_URNs</code> and{" "}
              <code className="font-mono text-xs">Final List</code>.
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
                    <dt className="text-xs text-emerald-900/70">
                      Student Name
                    </dt>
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
                        <dt className="text-xs text-red-900/70">
                          Scanned Name
                        </dt>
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

      {/* Development-only diagnostics & QR image upload test mode */}
      {IS_DEV ? (
        <Card className="border border-border ring-0">
          <CardHeader className="pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-sm font-medium">
                  <Wrench className="size-4 text-accent" />
                  Development Scanner Diagnostics &amp; Image Test Mode
                </CardTitle>
                <CardDescription>
                  Visible only in development mode to inspect ZXing frame
                  decoding and test QR images without a webcam.
                </CardDescription>
              </div>
              <div>
                <input
                  ref={devImageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(event) => void handleDevImageUpload(event)}
                  className="sr-only"
                  aria-label="Upload QR image for development decoding test"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => devImageInputRef.current?.click()}
                  className="gap-1.5"
                >
                  <ImageUp className="size-3.5" />
                  Test QR Image Upload
                </Button>
              </div>
            </div>
          </CardHeader>

          <Separator />

          <CardContent className="pt-4">
            <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-lg border border-border bg-background/60 p-3">
                <dt className="text-muted-foreground">Camera Initialized</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {diagnostics.cameraInitialized ? "true" : "false"}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-3">
                <dt className="text-muted-foreground">Selected Camera</dt>
                <dd className="mt-1 truncate font-mono text-foreground">
                  {diagnostics.selectedCameraLabel}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-3">
                <dt className="text-muted-foreground">
                  Video Playback Active
                </dt>
                <dd className="mt-1 font-mono text-foreground">
                  {diagnostics.videoPlaybackActive ? "true" : "false"} (
                  {diagnostics.videoDimensions})
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-3">
                <dt className="text-muted-foreground">Scanner Initialized</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {diagnostics.scannerInitialized ? "true" : "false"}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-3">
                <dt className="text-muted-foreground">Decode Attempts</dt>
                <dd className="mt-1 font-mono text-foreground">
                  {diagnostics.decodeAttempts}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-3">
                <dt className="text-muted-foreground">Failure Category</dt>
                <dd className="mt-1 truncate font-mono text-foreground">
                  {diagnostics.failureCategory}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-3 sm:col-span-2 lg:col-span-3">
                <dt className="text-muted-foreground">Last Decode Error</dt>
                <dd className="mt-1 break-all font-mono text-foreground">
                  {diagnostics.lastDecodeError}
                </dd>
              </div>
              <div className="rounded-lg border border-border bg-background/60 p-3 sm:col-span-2 lg:col-span-3">
                <dt className="text-muted-foreground">
                  Last Decoded Raw Text
                </dt>
                <dd className="mt-1 break-all font-mono text-foreground">
                  {diagnostics.lastDecodedRawText}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
