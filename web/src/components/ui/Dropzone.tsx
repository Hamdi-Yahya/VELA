import type { DragEvent } from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Upload,
  AlertCircle,
  FileSpreadsheet,
  X,
  ArrowRight,
  SlidersHorizontal,
  Table2,
} from "lucide-react";
import Button from "./Button";
import StatusBadge from "./StatusBadge";
import { Select } from "./Input";
import { formatBytes, formatInt } from "../../lib/format";
import {
  SUPPORTED_TABULAR_ACCEPT,
  CLIENT_TABULAR_PARSE_LIMIT_BYTES,
  SERVER_CONVERTED_SUFFIXES,
  convertToStandardCsvFile,
  inspectTabularFile,
  type DelimiterOption,
  type EncodingOption,
  type TabularPreview,
} from "../../lib/tabularImport";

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

const DELIMITER_LABELS: Record<"," | ";" | "\t" | "|", string> = {
  ",": "Koma (,)",
  ";": "Titik-koma (;)",
  "\t": "Tab (\\t)",
  "|": "Pipa (|)",
};

const FORMAT_CHIPS = ["CSV / TSV / TXT", "Excel", "JSON / JSONL", "Parquet / Feather / ARFF", "Stata / SPSS / SAS / HDF5"];

/** Dropzone Pintar VELA — concentric frame, drag lift, format badges, & pratinjau langsung */
export default function Dropzone({
  onFile,
  accept = SUPPORTED_TABULAR_ACCEPT,
  maxSizeMB = 10,
  disabled,
  previewBeforeSubmit = true,
  onLoadSample,
  sampleLabel = "Coba data contoh",
  headline = "Seret file dataset ke sini atau klik untuk memilih",
  hint,
}: DropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);

  const [delimiter, setDelimiter] = useState<DelimiterOption>("auto");
  const [encoding, setEncoding] = useState<EncodingOption>("utf-8");
  const [selectedSheet, setSelectedSheet] = useState<string>("");
  const [preview, setPreview] = useState<TabularPreview | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [converting, setConverting] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);

  const acceptLabels = accept
    .split(",")
    .map((s) => s.trim().replace(/^\./, "").toUpperCase())
    .filter(Boolean)
    .join(", ");

  const runInspection = useCallback(
    async (
      file: File,
      opts?: {
        delimiter?: DelimiterOption;
        encoding?: EncodingOption;
        sheet?: string;
      }
    ) => {
      setInspecting(true);
      setError(null);
      try {
        const res = await inspectTabularFile(file, opts);
        setPreview(res);
        if (res.selectedSheet && !opts?.sheet) {
          setSelectedSheet(res.selectedSheet);
        }
      } catch (err) {
        setPreview(null);
        setError(
          err instanceof Error
            ? err.message
            : "Gagal membaca struktur pratinjau file."
        );
      } finally {
        setInspecting(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!pendingFile) {
      setPreview(null);
      return;
    }
    void runInspection(pendingFile, {
      delimiter,
      encoding,
      sheet: selectedSheet || undefined,
    });
  }, [pendingFile, delimiter, encoding, selectedSheet, runInspection]);

  const handleFile = useCallback(
    async (file: File) => {
      setError(null);
      const ext = file.name.split(".").pop()?.toLowerCase();
      const allowed = accept
        .split(",")
        .map((s) => s.trim().replace(/^\./, "").toLowerCase());
      if (!ext || !allowed.includes(ext)) {
        setError(`Format belum didukung. Gunakan file ${acceptLabels}.`);
        return;
      }
      if (file.size === 0) {
        setError("File yang dipilih kosong. Pilih file yang berisi data tabel.");
        return;
      }
      const rawCapMB = maxSizeMB;
      if (file.size > rawCapMB * 1024 * 1024) {
        setError(
          `File terlalu besar (${formatBytes(file.size)}). Batas maksimum ${maxSizeMB} MB.`
        );
        return;
      }

      setDelimiter("auto");
      setEncoding("utf-8");
      setSelectedSheet("");

      if (file.size > CLIENT_TABULAR_PARSE_LIMIT_BYTES) {
        if (ext === "csv") {
          onFile(file);
          return;
        }
        setConverting(true);
        try {
          const csvFile = await convertToStandardCsvFile(file);
          if (csvFile.size > maxSizeMB * 1024 * 1024) {
            setError(`Hasil konversi melebihi batas ${maxSizeMB} MB (${formatBytes(csvFile.size)}).`);
            return;
          }
          onFile(csvFile);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Gagal memproses file.");
        } finally {
          setConverting(false);
        }
        return;
      }

      if (SERVER_CONVERTED_SUFFIXES.has(ext)) {
        setConverting(true);
        try {
          const csvFile = await convertToStandardCsvFile(file);
          if (csvFile.size > maxSizeMB * 1024 * 1024) {
            setError(
              `Hasil konversi tabel melebihi batas ${maxSizeMB} MB (${formatBytes(csvFile.size)}).`
            );
            return;
          }
          onFile(csvFile);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Gagal memproses file.");
        } finally {
          setConverting(false);
        }
        return;
      }

      if (previewBeforeSubmit) {
        setPendingFile(file);
      } else {
        try {
          const csvFile = await convertToStandardCsvFile(file);
          if (csvFile.size > maxSizeMB * 1024 * 1024) {
            setError(
              `Hasil konversi tabel melebihi batas ${maxSizeMB} MB (${formatBytes(csvFile.size)}).`
            );
            return;
          }
          onFile(csvFile);
        } catch (err) {
          setError(
            err instanceof Error ? err.message : "Gagal memproses file."
          );
        }
      }
    },
    [accept, acceptLabels, maxSizeMB, onFile, previewBeforeSubmit]
  );

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) void handleFile(file);
    },
    [handleFile]
  );

  const confirmUpload = async () => {
    if (!pendingFile) return;
    setConverting(true);
    setError(null);
    try {
      const csvFile = await convertToStandardCsvFile(pendingFile, {
        delimiter,
        encoding,
        sheet: selectedSheet || undefined,
      });
      if (csvFile.size > maxSizeMB * 1024 * 1024) {
        setError(
          `Ukuran tabel hasil konversi (${formatBytes(csvFile.size)}) melebihi batas ${maxSizeMB} MB. Simpan sebagian baris terlebih dahulu.`
        );
        return;
      }
      setPendingFile(null);
      setPreview(null);
      onFile(csvFile);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menyiapkan file untuk dianalisis."
      );
    } finally {
      setConverting(false);
    }
  };

  return (
    <div className="flex flex-col gap-3" data-tour="dropzone">
      {pendingFile ? (
        <div
          className="relative overflow-hidden border border-empiris-border bg-surface p-5 flex flex-col gap-4 vela-panel-enter"
          style={{
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--card-shadow)",
          }}
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-empiris-vivid"
          />
          {/* Header File & Badge Format */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-10 h-10 flex items-center justify-center bg-empiris-bg border border-empiris-border text-empiris shrink-0"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <FileSpreadsheet size={18} strokeWidth={1.7} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-fg truncate">
                    {pendingFile.name}
                  </p>
                  {preview && (
                    <StatusBadge
                      kind="empiris"
                      label={
                        preview.sourceFormat === "excel"
                          ? `Excel · ${preview.sheets.length} sheet`
                          : preview.sourceFormat === "json"
                            ? "JSON → Tabel"
                            : preview.sourceFormat === "tsv"
                              ? "TSV"
                              : `CSV · ${DELIMITER_LABELS[preview.detectedDelimiter]}`
                      }
                    />
                  )}
                </div>
                <p className="text-xs text-muted mt-0.5 tabular-nums">
                  {formatBytes(pendingFile.size)}
                  {preview
                    ? ` · ${formatInt(preview.totalRows)} baris · ${formatInt(preview.columns.length)} kolom terdeteksi`
                    : " · Memeriksa struktur tabel…"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setPendingFile(null);
                setPreview(null);
                setError(null);
              }}
              disabled={disabled || converting}
              className="vela-pressable text-muted hover:text-fg hover:bg-subtle p-1.5 cursor-pointer"
              style={{ borderRadius: "var(--radius-xs)" }}
              aria-label="Batalkan pilihan file"
            >
              <X size={16} strokeWidth={1.6} />
            </button>
          </div>

          {/* Kontrol Sheet Excel atau Delimiter/Encoding CSV */}
          {preview && (
            <div
              className="p-3.5 bg-subtle/70 border border-line space-y-3"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">
                <SlidersHorizontal size={12} className="text-empiris" />
                Pengaturan pembacaan tabel
              </div>

              {preview.sourceFormat === "excel" && preview.sheets.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select
                    label="Pilih sheet Excel"
                    value={selectedSheet || preview.selectedSheet}
                    onChange={(e) => setSelectedSheet(e.target.value)}
                    options={preview.sheets.map((s) => ({
                      value: s,
                      label: s,
                    }))}
                  />
                  <div className="flex items-end text-xs text-muted pb-1.5">
                    Sheet yang dipilih otomatis dikonversi ke CSV UTF-8 di browser sebelum dianalisis.
                  </div>
                </div>
              )}

              {(preview.sourceFormat === "csv" ||
                preview.sourceFormat === "tsv") && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select
                    label="Pemisah kolom (Delimiter)"
                    value={delimiter}
                    onChange={(e) =>
                      setDelimiter(e.target.value as DelimiterOption)
                    }
                    options={[
                      {
                        value: "auto",
                        label: `Deteksi otomatis (${DELIMITER_LABELS[preview.detectedDelimiter]})`,
                      },
                      { value: ",", label: "Koma (,)" },
                      { value: ";", label: "Titik-koma (;) — Excel Indonesia" },
                      { value: "\t", label: "Tab (\\t)" },
                      { value: "|", label: "Pipa (|)" },
                    ]}
                  />
                  <Select
                    label="Karakter encoding"
                    value={encoding}
                    onChange={(e) =>
                      setEncoding(e.target.value as EncodingOption)
                    }
                    options={[
                      { value: "utf-8", label: "UTF-8 (Standar)" },
                      {
                        value: "windows-1252",
                        label: "Windows-1252 (Excel Lama)",
                      },
                      { value: "iso-8859-1", label: "ISO-8859-1 (Latin-1)" },
                    ]}
                  />
                </div>
              )}

              {preview.sourceFormat === "json" && (
                <p className="text-xs text-fg-2">
                  Struktur objek JSON otomatis diratakan menjadi kolom tabel CSV di memori browser.
                </p>
              )}
            </div>
          )}

          {/* Pratinjau 6 Baris Pertama */}
          {inspecting ? (
            <p className="text-xs text-muted py-3">
              Membaca pratinjau baris pertama…
            </p>
          ) : (
            preview &&
            preview.columns.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span className="inline-flex items-center gap-1.5 font-medium text-fg-2">
                    <Table2 size={13} className="text-empiris" />
                    Pratinjau {Math.min(6, preview.previewRows.length)} baris pertama
                  </span>
                  {preview.columns.length > 8 && (
                    <span className="tabular-nums">
                      Menampilkan 8 dari {preview.columns.length} kolom
                    </span>
                  )}
                </div>
                <div
                  className="border border-line overflow-x-auto max-h-48 bg-surface"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-subtle border-b border-line">
                      <tr>
                        {preview.columns.slice(0, 8).map((col) => (
                          <th
                            key={col}
                            className="px-3 py-2 font-mono font-semibold text-fg whitespace-nowrap"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {preview.previewRows.map((r, idx) => (
                        <tr key={idx} className="hover:bg-subtle/50">
                          {preview.columns.slice(0, 8).map((col) => (
                            <td
                              key={col}
                              className="px-3 py-1.5 text-fg-2 whitespace-nowrap max-w-[180px] truncate"
                            >
                              {r[col] === "" ? (
                                <span className="text-muted">—</span>
                              ) : (
                                r[col]
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          )}

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line">
            <Button
              type="button"
              variant="primary"
              size="md"
              loading={converting}
              icon={<ArrowRight size={14} strokeWidth={1.7} />}
              onClick={() => void confirmUpload()}
              disabled={disabled || inspecting || !preview}
            >
              {preview?.needsConversion
                ? "Konversi & analisis sekarang"
                : "Analisis sekarang"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => inputRef.current?.click()}
              disabled={disabled || converting}
            >
              Ganti file
            </Button>
          </div>
        </div>
      ) : (
        <div
          className="bg-surface border border-line p-2"
          style={{
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--card-shadow)",
          }}
        >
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
              "border border-dashed flex flex-col items-center justify-center gap-4 py-10 px-6 text-center transition-[background-color,border-color,transform] duration-[160ms] ease-out",
              dragging
                ? "border-empiris-vivid bg-empiris-bg/75"
                : "border-line hover:border-empiris/60 bg-bg/45",
              disabled ? "opacity-50 pointer-events-none" : "",
            ].join(" ")}
            style={{ borderRadius: "calc(var(--radius-lg) - 6px)" }}
          >
            <button
              type="button"
              disabled={disabled}
              onClick={() => inputRef.current?.click()}
              className="flex flex-col items-center gap-3 cursor-pointer group"
              aria-label="Pilih file dataset"
            >
              <div
                className={[
                  "w-12 h-12 flex items-center justify-center border transition-transform duration-[180ms] ease-out",
                  dragging
                    ? "bg-empiris-vivid text-white border-empiris-vivid -translate-y-1"
                    : "bg-surface text-empiris border-empiris-border [@media(hover:hover)]:group-hover:-translate-y-0.5",
                ].join(" ")}
                style={{
                  borderRadius: "var(--radius-md)",
                  boxShadow: "var(--card-shadow)",
                }}
              >
                <Upload size={20} strokeWidth={1.7} aria-hidden />
              </div>
              <div className="space-y-1.5">
                <p className="vela-heading text-[16px] font-semibold text-fg">
                  {dragging ? "Lepaskan file dataset di sini" : headline}
                </p>
                <p className="text-[13px] text-muted max-w-lg">
                  {hint ??
                    `Batas maks. ${maxSizeMB} MB · deteksi sheet Excel & pemisah kolom otomatis`}
                </p>
              </div>
            </button>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {FORMAT_CHIPS.map((fmt) => (
                <span
                  key={fmt}
                  className="px-2 py-0.5 text-[10.5px] font-mono font-medium bg-surface border border-line text-muted"
                  style={{ borderRadius: 6 }}
                >
                  {fmt}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => inputRef.current?.click()}
                disabled={disabled}
              >
                Pilih file dataset
              </Button>
              {onLoadSample && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={<FileSpreadsheet size={13} strokeWidth={1.6} />}
                  onClick={onLoadSample}
                  disabled={disabled}
                >
                  {sampleLabel}
                </Button>
              )}
            </div>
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
          if (file) void handleFile(file);
          e.target.value = "";
        }}
        aria-hidden
      />

      {error && (
        <div
          className="relative overflow-hidden flex items-start gap-2.5 text-[13px] text-fg bg-critical-bg border border-critical/30 px-3.5 py-2.5 vela-panel-enter"
          style={{ borderRadius: "var(--radius-sm)" }}
          role="alert"
        >
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-critical"
          />
          <AlertCircle
            size={15}
            strokeWidth={1.7}
            className="text-critical shrink-0 mt-0.5"
            aria-hidden
          />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
