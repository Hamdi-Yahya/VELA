import type { DragEvent } from "react";
import { useCallback, useRef, useState } from "react";
import { Upload, AlertCircle } from "lucide-react";

interface DropzoneProps {
  onFile: (file: File) => void;
  accept?: string;
  maxSizeMB?: number;
  disabled?: boolean;
}

/** Area drag & drop file — klik atau seret */
export default function Dropzone({
  onFile,
  accept = ".csv",
  maxSizeMB = 10,
  disabled,
}: DropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  /** Validasi dan teruskan file ke parent */
  const handleFile = useCallback(
    (file: File) => {
      setError(null);
      const ext = file.name.split(".").pop()?.toLowerCase();
      if (!ext || !accept.includes(ext)) {
        setError(`File harus berformat ${accept.replace(/\./g, "").toUpperCase()}.`);
        return;
      }
      if (file.size > maxSizeMB * 1024 * 1024) {
        setError(`Ukuran file maksimal ${maxSizeMB} MB.`);
        return;
      }
      onFile(file);
    },
    [accept, maxSizeMB, onFile]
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

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={[
          "w-full border-2 border-dashed flex flex-col items-center gap-3 py-10 px-6 cursor-pointer",
          "transition-colors text-center focus:outline-2 focus:outline-offset-2 focus:outline-line-strong",
          dragging
            ? "border-line-strong bg-subtle"
            : "border-line hover:border-fg-2 bg-surface",
          disabled ? "opacity-50 pointer-events-none" : "",
        ].join(" ")}
        style={{ borderRadius: "var(--radius-md)" }}
        aria-label="Upload file dataset"
      >
        <Upload size={24} className="text-muted" aria-hidden />
        <div>
          <p className="text-sm font-medium text-fg">
            Seret file ke sini atau klik untuk memilih
          </p>
          <p className="text-xs text-muted mt-1">
            Format {accept.replace(/\./g, "").toUpperCase()}, maks. {maxSizeMB} MB
          </p>
        </div>
      </button>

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
        <p className="flex items-center gap-1.5 text-xs text-critical">
          <AlertCircle size={12} aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}
