"use client";

import { useCallback, useState } from "react";
import { Upload, File, X } from "lucide-react";
import clsx from "clsx";
import type { FileFormat } from "@/lib/types";
import { ACCEPTED_EXTENSIONS } from "@/lib/types";

interface FileUploadProps {
  acceptedFormats: FileFormat[];
  onFileSelect: (file: File) => void;
  currentFile?: File | null;
  onClear?: () => void;
}

export function FileUpload({
  acceptedFormats,
  onFileSelect,
  currentFile,
  onClear,
}: FileUploadProps) {
  const [dragging, setDragging] = useState(false);

  const accept = acceptedFormats
    .flatMap((f) => ACCEPTED_EXTENSIONS[f])
    .join(",");

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) onFileSelect(file);
    },
    [onFileSelect]
  );

  if (currentFile) {
    return (
      <div className="card-nested flex items-center gap-3 rounded-xl px-4 py-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
          <File size={16} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink">{currentFile.name}</p>
          <p className="text-xs text-ink-faint">
            {(currentFile.size / 1024).toFixed(1)} KB
          </p>
        </div>
        {onClear && (
          <button
            onClick={onClear}
            className="btn-hover-border rounded-lg p-1.5 text-ink-faint hover:bg-surface-raised hover:text-ink"
            aria-label="Remove file"
          >
            <X size={16} />
          </button>
        )}
      </div>
    );
  }

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={clsx(
        "upload-zone flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border px-6 py-10 text-center",
        dragging && "dragging"
      )}
    >
      <input
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFileSelect(file);
        }}
      />
      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface text-ink-muted">
        <Upload size={20} strokeWidth={1.75} />
      </div>
      <p className="text-sm font-medium text-ink">
        Drop your file here, or{" "}
        <span className="text-accent">browse</span>
      </p>
      <p className="mt-1 text-xs text-ink-faint">
        {acceptedFormats.map((f) => f.toUpperCase()).join(", ")} · Max 50 MB
      </p>
    </label>
  );
}
