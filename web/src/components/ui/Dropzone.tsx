import type { DragEvent } from "react";
import { useCallback, useRef, useState } from "react";
import { Upload, AlertCircle, FileSpreadsheet, X, ArrowRight } from "lucide-react";
import Button from "./Button";
import { formatBytes } from "../../lib/format";

interface DropzoneProps {
  onFile: (file: File) => void;
  accept?: string;
  maxSizeMB?: number;
  disabled?: boolean;
  previewBeforeSubmit?: boolean;
  onLoadSample?: () => void;
  sampleLabel?: string;
  headline?: string;
  hint?: string;
}

/** Area drag & drop monokrom dengan validasi sebelum upload (design.md §8.1 & §9) */
export default function Dropzone({
  onFile,
  accept = ".csv",
  maxSizeMB = 10,
  disabled,
  previewBeforeSubmit = false,
  onLoadSample,
  sampleLabel = "Coba data contoh",
  headline = "Seret file CSV ke sini atau klik untuk memilih",
  hint,
}: DropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const acceptLabels = accept
    .split(",")
    .map((s) => s.trim().replace(/^\./, "").toUpperCase())
    .filter(Boolean)
    .join(", ");

  const handleFile = useCallback(
    (file: File) => {
      setError(null);
      const ext = file.name.split(".").pop()?.toLowerCase();
      const allowed = accept
        .split(",")
        .map((s) => s.trim().replace(/^\./, "").toLowerCase());
      if (!ext || !allowed.includes(ext)) {
        setError(`VELA versi web hanya membaca file ${acceptLabels}.`);
        return;
      }
      if (file.size === 0) {
        setError("File yang dipilih kosong. Pilih file yang berisi data.");
        return;
      }
      if (file.size > maxSizeMB * 1024 * 1024) {
        setError(
          `File terlalu besar (${formatBytes(file.size)}). Batasnya ${maxSizeMB} MB. Coba simpan sebagian baris saja, lalu unggah lagi.`
        );
        return;
      }
      if (previewBeforeSubmit) {
        setPendingFile(file);
      } else {
        onFile(file);
      }
    },
    [accept, acceptLabels, maxSizeMB, onFile, previewBeforeSubmit]
  );

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  const confirmUpload = () => {
    if (!pendingFile) return;
    const f = pendingFile;
    setPendingFile(null);
    onFile(f);
  };

  return (
    <div className="flex flex-col gap-3">
      {pendingFile ? (
        <div
          className="border border-line-strong bg-surface p-5 flex flex-col gap-4 dora-panel-enter"
          style={{ borderRadius: "var(--radius-md)" }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 flex items-center justify-center bg-subtle border border-line text-fg shrink-0"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <FileSpreadsheet size={18} strokeWidth={1.5} />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-fg truncate">
                  {pendingFile.name}
                </p>
                <p className="text-[13px] text-muted mt-0.5 tabular-nums">
                  {formatBytes(pendingFile.size)} · Siap dianalisis
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPendingFile(null)}
              disabled={disabled}
              className="text-muted hover:text-fg p-1 cursor-pointer"
              aria-label="Batalkan pilihan file"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line">
            <Button
              type="button"
              variant="primary"
              size="md"
              icon={<ArrowRight size={14} strokeWidth={1.5} />}
              onClick={confirmUpload}
              disabled={disabled}
            >
              Analisis sekarang
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => inputRef.current?.click()}
              disabled={disabled}
            >
              Ganti file
            </Button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={(e) => {
            if (e.currentTarget === e.target) setDragging(false);
          }}
          onDrop={onDrop}
          className={[
            "border border-dashed flex flex-col items-center justify-center gap-4 py-10 px-6 text-center transition-colors duration-[120ms] ease-out",
            dragging
              ? "border-line-strong bg-subtle"
              : "border-line hover:border-line-strong bg-surface",
            disabled ? "opacity-50 pointer-events-none" : "",
          ].join(" ")}
          style={{ borderRadius: "var(--radius-md)" }}
        >
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center gap-2.5 cursor-pointer"
            aria-label="Pilih file dataset"
          >
            <Upload size={22} strokeWidth={1.5} className="text-muted" aria-hidden />
            <div className="space-y-1">
              <p className="text-[15px] font-medium text-fg">
                {dragging ? "Lepaskan file di sini" : headline}
              </p>
              <p className="text-[13px] text-muted">
                {hint ?? `${acceptLabels} · maksimal ${maxSizeMB} MB · 120 kolom pertama`}
              </p>
            </div>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={disabled}
            >
              Pilih file
            </Button>
            {onLoadSample && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<FileSpreadsheet size={13} strokeWidth={1.5} />}
                onClick={onLoadSample}
                disabled={disabled}
              >
                {sampleLabel}
              </Button>
            )}
          </div>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
        aria-hidden
      />

      {error && (
        <div
          className="flex items-start gap-2 text-[13px] text-fg bg-critical-bg border border-line border-l-[3px] border-l-critical px-3.5 py-2.5"
          style={{ borderRadius: "var(--radius-sm)" }}
          role="alert"
        >
          <AlertCircle size={15} strokeWidth={1.5} className="text-critical shrink-0 mt-0.5" aria-hidden />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
