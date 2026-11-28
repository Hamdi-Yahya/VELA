import type { DragEvent } from "react";
import { useCallback, useRef, useState } from "react";
import {
  Upload,
  AlertCircle,
  FileSpreadsheet,
  Sparkles,
  CheckCircle2,
  X,
  ArrowRight,
} from "lucide-react";
import Button from "./Button";
import { formatBytes } from "../../lib/format";

interface DropzoneProps {
  onFile: (file: File) => void;
  accept?: string;
  maxSizeMB?: number;
  disabled?: boolean;
  /** Tampilkan pratinjau file sebelum diproses (pengguna klik tombol Analisis) */
  previewBeforeSubmit?: boolean;
  /** Tombol satu-klik "Coba Data Contoh" langsung di dalam dropzone */
  onLoadSample?: () => void;
  sampleLabel?: string;
  headline?: string;
  hint?: string;
}

/** Area drag & drop interaktif — animasi drag-over, pratinjau file, dan tombol contoh 1-klik */
export default function Dropzone({
  onFile,
  accept = ".csv",
  maxSizeMB = 10,
  disabled,
  previewBeforeSubmit = false,
  onLoadSample,
  sampleLabel = "Coba Data Contoh",
  headline = "Seret & lepaskan file ke sini, atau klik untuk memilih",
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

  /** Validasi file lalu kirim atau tampilkan pratinjau */
  const handleFile = useCallback(
    (file: File) => {
      setError(null);
      const ext = file.name.split(".").pop()?.toLowerCase();
      const allowed = accept
        .split(",")
        .map((s) => s.trim().replace(/^\./, "").toLowerCase());
      if (!ext || !allowed.includes(ext)) {
        setError(`Format file belum didukung. Gunakan format ${acceptLabels}.`);
        return;
      }
      if (file.size > maxSizeMB * 1024 * 1024) {
        setError(
          `Ukuran file (${formatBytes(file.size)}) melebihi batas maksimal ${maxSizeMB} MB.`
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
          className="border-2 border-accent-border bg-accent-soft/35 p-5 sm:p-6 flex flex-col gap-4 animate-fade-in"
          style={{ borderRadius: "var(--radius-md)" }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-11 h-11 flex items-center justify-center bg-surface border border-accent-border text-accent shrink-0"
                style={{ borderRadius: "var(--radius-sm)", boxShadow: "var(--shadow-xs)" }}
              >
                <FileSpreadsheet size={20} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-good shrink-0" />
                  <p className="text-sm font-semibold text-fg truncate">
                    {pendingFile.name}
                  </p>
                </div>
                <p className="text-xs text-muted mt-0.5 tabular-nums">
                  {formatBytes(pendingFile.size)} · Siap dianalisis oleh DORA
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
              <X size={16} />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-accent-border/50">
            <Button
              type="button"
              variant="primary"
              size="md"
              icon={<ArrowRight size={14} />}
              onClick={confirmUpload}
              disabled={disabled}
            >
              Analisis Sekarang
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => inputRef.current?.click()}
              disabled={disabled}
            >
              Ganti File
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
            "relative overflow-hidden border-2 border-dashed flex flex-col items-center justify-center gap-4 py-10 px-6 text-center transition-all duration-200",
            dragging
              ? "border-accent bg-accent-soft/60 scale-[1.005] shadow-[var(--shadow-accent)]"
              : "border-line hover:border-accent-border bg-surface studio-dots hover:bg-accent-soft/20",
            disabled ? "opacity-55 pointer-events-none" : "",
          ].join(" ")}
          style={{ borderRadius: "var(--radius-lg)" }}
        >
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent rounded-lg"
            aria-label="Pilih file untuk diunggah"
          >
            <div
              className={[
                "w-12 h-12 flex items-center justify-center border transition-all duration-200",
                dragging
                  ? "bg-accent text-accent-fg border-accent scale-110"
                  : "bg-surface text-accent border-accent-border shadow-[var(--shadow-sm)] animate-float-gentle",
              ].join(" ")}
              style={{ borderRadius: "var(--radius-md)" }}
            >
              <Upload size={22} aria-hidden />
            </div>

            <div className="space-y-1">
              <p className="text-sm sm:text-base font-semibold text-fg">
                {dragging ? "Lepaskan file di sini untuk memproses" : headline}
              </p>
              <p className="text-xs text-muted">
                {hint ?? `Mendukung format ${acceptLabels} · Maksimal ${maxSizeMB} MB`}
              </p>
            </div>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => inputRef.current?.click()}
              disabled={disabled}
            >
              Pilih File dari Komputer
            </Button>
            {onLoadSample && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon={<Sparkles size={13} className="text-accent" />}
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
        <p
          className="flex items-center gap-2 text-xs text-critical bg-critical-bg border border-critical-border px-3 py-2 animate-fade-in"
          style={{ borderRadius: "var(--radius-sm)" }}
          role="alert"
        >
          <AlertCircle size={14} className="shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}
