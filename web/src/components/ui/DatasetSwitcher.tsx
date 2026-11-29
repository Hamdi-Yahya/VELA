import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useNavigate } from "react-router-dom";
import {
  FileSpreadsheet,
  ChevronDown,
  X,
  History,
  Upload,
} from "lucide-react";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { formatInt } from "../../lib/format";

/** Switcher dataset aktif di header sesuai design.md §6.1 */
export default function DatasetSwitcher() {
  const analysis = useDatasetStore((s) => s.analysis);
  const clear = useDatasetStore((s) => s.clear);
  const addToast = useUiStore((s) => s.addToast);
  const navigate = useNavigate();

  if (!analysis) {
    return (
      <span className="hidden sm:inline text-xs text-muted px-2">
        Belum ada dataset
      </span>
    );
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-fg bg-surface border border-line hover:border-line-strong transition-colors duration-[120ms] ease-out max-w-[240px] cursor-pointer"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Menu dataset aktif"
        >
          <FileSpreadsheet size={13} strokeWidth={1.5} className="text-muted shrink-0" />
          <span className="truncate font-medium">{analysis.filename}</span>
          <span className="hidden xl:inline text-muted tabular-nums shrink-0">
            · {formatInt(analysis.profile.rows)} baris
          </span>
          <ChevronDown size={12} strokeWidth={1.5} className="text-muted shrink-0" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-[220px] bg-surface border border-line py-1 dora-panel-enter"
          style={{
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--popover-shadow)",
          }}
        >
          <div className="px-3 py-2 border-b border-line">
            <p className="text-xs font-semibold text-fg truncate">
              {analysis.filename}
            </p>
            <p className="text-xs text-muted mt-0.5 tabular-nums">
              {formatInt(analysis.profile.rows)} baris ·{" "}
              {formatInt(analysis.profile.columns)} kolom
            </p>
          </div>

          <DropdownMenu.Item
            onClick={() => {
              clear();
              navigate("/");
            }}
            className="flex items-center gap-2 px-3 py-2 text-xs text-fg-2 hover:text-fg hover:bg-subtle cursor-pointer outline-none"
          >
            <Upload size={13} strokeWidth={1.5} />
            Ganti dataset
          </DropdownMenu.Item>

          <DropdownMenu.Item
            onClick={() => navigate("/dataset#riwayat-versi")}
            className="flex items-center gap-2 px-3 py-2 text-xs text-fg-2 hover:text-fg hover:bg-subtle cursor-pointer outline-none"
          >
            <History size={13} strokeWidth={1.5} />
            Lihat riwayat versi
          </DropdownMenu.Item>

          <DropdownMenu.Separator className="h-px bg-line my-1" />

          <DropdownMenu.Item
            onClick={() => {
              clear();
              addToast("Dataset aktif ditutup.", "info");
            }}
            className="flex items-center gap-2 px-3 py-2 text-xs text-critical cursor-pointer hover:bg-critical-bg outline-none"
          >
            <X size={13} strokeWidth={1.5} />
            Tutup dataset
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
