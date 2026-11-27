"use client";

import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  RefreshCw,
  Trash2,
  Upload,
} from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/dashboard/data-table";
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
import type {
  TeacherCsvPreviewRow,
  TeacherCsvRowStatus,
  TeacherImportSummary,
} from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const ROW_STATUS_CONFIG: Record<
  TeacherCsvRowStatus,
  { label: string; className: string }
> = {
  valid: {
    label: "Valid",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  duplicate: {
    label: "Duplicate",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  invalid: {
    label: "Invalid",
    className: "border-red-200 bg-red-50 text-red-800",
  },
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isCsvFile(file: File): boolean {
  return file.name.trim().toLowerCase().endsWith(".csv");
}

interface SelectedFileMeta {
  name: string;
  size: number;
}

interface CsvUploadProps {
  previewRows: readonly TeacherCsvPreviewRow[];
  mockSummary: TeacherImportSummary;
}

export function CsvUpload({ previewRows, mockSummary }: CsvUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<SelectedFileMeta | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [demoPreviewTriggered, setDemoPreviewTriggered] = useState(false);

  function handleFileSelection(file: File | undefined) {
    if (!file) {
      return;
    }

    if (!isCsvFile(file)) {
      setValidationError(
        `Unsupported file "${file.name}". Please select a valid .csv file only.`
      );
      setSelectedFile(null);
      setDemoPreviewTriggered(false);
      return;
    }

    if (file.size === 0) {
      setValidationError(
        `The selected file "${file.name}" is empty (0 B). Please choose a populated .csv file.`
      );
      setSelectedFile(null);
      setDemoPreviewTriggered(false);
      return;
    }

    setValidationError(null);
    setSelectedFile({
      name: file.name,
      size: file.size,
    });
    setDemoPreviewTriggered(false);
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    handleFileSelection(file);
    // Reset input value so re-selecting the same filename triggers onChange cleanly.
    event.target.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    handleFileSelection(file);
  }

  function handleRemoveFile() {
    setSelectedFile(null);
    setValidationError(null);
    setDemoPreviewTriggered(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleTriggerPreview() {
    if (!selectedFile) {
      setValidationError("Select a .csv file before running the import preview.");
      return;
    }
    setValidationError(null);
    setDemoPreviewTriggered(true);
  }

  const previewColumns: readonly DataTableColumn<TeacherCsvPreviewRow>[] = [
    {
      key: "rowNumber",
      header: "Row",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          #{row.rowNumber}
        </span>
      ),
    },
    {
      key: "urn",
      header: "URN",
      cell: (row) => (
        <span className="font-mono text-xs text-foreground">{row.urn}</span>
      ),
    },
    {
      key: "studentName",
      header: "Student Name",
      cell: (row) => (
        <span className="font-medium text-foreground">{row.studentName}</span>
      ),
    },
    {
      key: "department",
      header: "Department",
      cell: (row) => (
        <span className="text-muted-foreground">{row.department}</span>
      ),
    },
    {
      key: "status",
      header: "Validation",
      cell: (row) => {
        const badge = ROW_STATUS_CONFIG[row.status];
        return (
          <Badge variant="outline" className={badge.className}>
            {badge.label}
          </Badge>
        );
      },
    },
    {
      key: "note",
      header: "Note",
      cell: (row) => (
        <span className="text-xs text-muted-foreground">{row.note}</span>
      ),
    },
  ];

  const summaryItems = [
    { label: "Total Rows", value: mockSummary.totalRows },
    { label: "Valid URNs", value: mockSummary.validUrns },
    { label: "Duplicate URNs", value: mockSummary.duplicateUrns },
    { label: "Invalid URNs", value: mockSummary.invalidUrns },
    {
      label: "Successfully Imported",
      value: mockSummary.importedRecords,
      highlight: true,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Phase 2 UI-only notice */}
      <div className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3.5 text-xs leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-accent" />
        <p>
          <span className="font-medium text-foreground">
            Phase 2 UI Preview Only:
          </span>{" "}
          CSV selection and extension checks run locally in your browser. No
          file is uploaded, no API request is sent, and no records are saved to
          Google Sheets. Full CSV parsing and import logic will be wired in
          Phase 4.
        </p>
      </div>

      {/* Upload & File Selection Card */}
      <Card className="border border-border ring-0">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-base font-medium">
            <Upload className="size-4 text-accent" />
            Upload Teacher Attendance CSV
          </CardTitle>
          <CardDescription>
            Accepts <code className="font-mono text-xs">.csv</code> files only.
            Select or drag a file to preview the import workflow.
          </CardDescription>
        </CardHeader>

        <Separator />

        <CardContent className="space-y-4 pt-5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleInputChange}
            className="sr-only"
            aria-label="Choose a CSV file"
          />

          <div
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={cn(
              "flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors",
              isDragging
                ? "border-accent bg-accent/5"
                : "border-border bg-background/60"
            )}
          >
            <span className="mb-3 flex size-11 items-center justify-center rounded-full border border-border bg-card text-accent">
              <FileSpreadsheet className="size-5" />
            </span>
            <p className="text-sm font-medium text-foreground">
              Drag and drop your teacher attendance CSV here
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Only <span className="font-mono">.csv</span> files are accepted
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4"
            >
              Browse files
            </Button>
          </div>

          {validationError ? (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3.5 py-2.5 text-xs text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          ) : null}

          {selectedFile ? (
            <div className="flex flex-col gap-3 rounded-xl border border-border bg-background/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-accent">
                  <FileSpreadsheet className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {selectedFile.name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Size: {formatFileSize(selectedFile.size)} · Valid .csv
                    extension
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="gap-1.5"
                >
                  <RefreshCw className="size-3.5" />
                  Replace file
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRemoveFile}
                  className="gap-1.5 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                  Remove
                </Button>
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              {selectedFile
                ? "File validated locally. Run demo preview to inspect mock import output."
                : "Select a .csv file to enable the Phase 2 demo import button."}
            </p>
            <Button
              type="button"
              onClick={handleTriggerPreview}
              disabled={!selectedFile}
              className="h-9 px-4"
            >
              Import CSV (UI Preview)
            </Button>
          </div>

          {demoPreviewTriggered && selectedFile ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-lg border border-accent/40 bg-accent/10 px-3.5 py-2.5 text-xs text-foreground"
            >
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent" />
              <div>
                <p className="font-medium">
                  UI Preview Simulated for &ldquo;{selectedFile.name}&rdquo;
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  This is a Phase 2 interface demonstration only. No records
                  were uploaded or saved to Google Sheets.
                </p>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Mock Import Result Section */}
      <Card className="border border-border ring-0">
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-medium">
                Import Summary (Mock Preview)
              </CardTitle>
              <CardDescription>
                Sample breakdown showing how Phase 4 import metrics will appear.
              </CardDescription>
            </div>
            <Badge
              variant="outline"
              className="border-border bg-background text-xs font-normal text-muted-foreground"
            >
              Mock Result · Not Saved
            </Badge>
          </div>
        </CardHeader>

        <Separator />

        <CardContent className="pt-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {summaryItems.map((item) => (
              <div
                key={item.label}
                className={cn(
                  "rounded-lg border p-3.5",
                  item.highlight
                    ? "border-accent/40 bg-accent/5"
                    : "border-border bg-background/60"
                )}
              >
                <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                  {item.label}
                </p>
                <p className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Mock CSV Preview Table */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium text-foreground">
              Sample CSV Row Preview
            </h2>
            <p className="text-xs text-muted-foreground">
              Mock validation rows illustrating valid, duplicate, and invalid
              URN states.
            </p>
          </div>
          <Badge
            variant="outline"
            className="border-border bg-card text-xs font-normal text-muted-foreground"
          >
            Preview Rows: {previewRows.length}
          </Badge>
        </div>

        <DataTable
          data={previewRows}
          columns={previewColumns}
          getRowKey={(row) => `${row.rowNumber}-${row.urn}`}
        />
      </div>
    </div>
  );
}
