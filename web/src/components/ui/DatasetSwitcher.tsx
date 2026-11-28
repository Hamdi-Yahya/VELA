import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useNavigate } from "react-router-dom";
import {
  FileSpreadsheet,
  ChevronDown,
  X,
  Database,
  BarChart2,
  FileText,
  Sparkles,
  Upload,
} from "lucide-react";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { previewAnalysis } from "../../dev/preview";
import { formatInt } from "../../lib/format";

/** Quick switcher dataset aktif di header — menampilkan ringkasan baris × kolom & aksi cepat */
export default function DatasetSwitcher() {
  const analysis = useDatasetStore((s) => s.analysis);
  const setDataset = useDatasetStore((s) => s.setDataset);
  const clear = useDatasetStore((s) => s.clear);
  const addToast = useUiStore((s) => s.addToast);
  const navigate = useNavigate();

  if (!analysis) {
    return (
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-muted hover:text-fg border border-dashed border-line hover:border-accent-border hover:bg-accent-soft/40 transition-all cursor-pointer active:scale-[0.98]"
            style={{ borderRadius: "var(--radius-sm)" }}
            aria-label="Pilih atau muat dataset"
          >
            <FileSpreadsheet size={13} className="shrink-0" />
            <span>Belum ada dataset</span>
            <ChevronDown size={11} className="shrink-0" />
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={6}
            className="z-50 min-w-[220px] bg-surface-elevated border border-line p-1.5 animate-popover-in"
            style={{
              borderRadius: "var(--radius-md)",
              boxShadow: "var(--shadow-md)",
            }}
          >
            <DropdownMenu.Item
              onClick={() => navigate("/")}
              className="flex items-center gap-2 px-2.5 py-2 text-xs text-fg hover:bg-subtle cursor-pointer outline-none"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <Upload size={13} className="text-muted" />
              Unggah file CSV baru
            </DropdownMenu.Item>
            <DropdownMenu.Item
              onClick={() => {
                setDataset(previewAnalysis);
                addToast("Dataset contoh dimuat.", "success");
              }}
              className="flex items-center gap-2 px-2.5 py-2 text-xs text-accent font-medium hover:bg-accent-soft cursor-pointer outline-none"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <Sparkles size={13} />
              Muat data contoh instan
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    );
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-2 px-2.5 py-1.5 text-xs text-fg bg-surface border border-line hover:border-accent-border hover:bg-accent-soft/30 transition-all max-w-[240px] cursor-pointer active:scale-[0.98]"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Dataset aktif"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden />
          <FileSpreadsheet size={13} className="text-accent shrink-0" />
          <span className="truncate font-medium">{analysis.filename}</span>
          <span className="hidden xl:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono tabular-nums bg-subtle text-muted rounded shrink-0">
            {formatInt(analysis.profile.rows)}×{analysis.profile.columns}
          </span>
          <ChevronDown size={12} className="text-muted shrink-0" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-[240px] bg-surface-elevated border border-line p-1.5 animate-popover-in"
          style={{
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--shadow-md)",
          }}
        >
          <div className="px-2.5 py-2 mb-1 border-b border-line">
            <p className="text-xs font-semibold text-fg truncate">
              {analysis.filename}
            </p>
            <p className="text-[11px] text-muted mt-0.5 tabular-nums">
              {formatInt(analysis.profile.rows)} baris × {analysis.profile.columns} kolom ·{" "}
              {formatInt(analysis.profile.missing_values)} kosong
            </p>
          </div>

          <DropdownMenu.Item
            onClick={() => navigate("/dataset")}
            className="flex items-center gap-2 px-2.5 py-2 text-xs text-fg-2 hover:text-fg hover:bg-subtle cursor-pointer outline-none"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <Database size={13} className="text-muted" />
            Buka Dataset & Cleaning
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onClick={() => navigate("/analisis")}
            className="flex items-center gap-2 px-2.5 py-2 text-xs text-fg-2 hover:text-fg hover:bg-subtle cursor-pointer outline-none"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <BarChart2 size={13} className="text-muted" />
            Buka Analisis & Grafik
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onClick={() => navigate("/laporan")}
            className="flex items-center gap-2 px-2.5 py-2 text-xs text-fg-2 hover:text-fg hover:bg-subtle cursor-pointer outline-none"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <FileText size={13} className="text-muted" />
            Pratinjau Laporan
          </DropdownMenu.Item>

          <DropdownMenu.Separator className="h-px bg-line my-1" />

          <DropdownMenu.Item
            onClick={() => {
              clear();
              addToast("Dataset aktif dihapus dari sesi.", "info");
            }}
            className="flex items-center gap-2 px-2.5 py-2 text-xs text-critical cursor-pointer hover:bg-critical-bg outline-none"
            style={{ borderRadius: "var(--radius-sm)" }}
          >
            <X size={13} />
            Lepaskan dataset aktif
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
