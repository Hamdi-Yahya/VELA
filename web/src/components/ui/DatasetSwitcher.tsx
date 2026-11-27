import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { FileText, ChevronDown, X } from "lucide-react";
import { useDatasetStore } from "../../lib/store/useDatasetStore";

/** Switcher dataset aktif di header — tampilkan nama file atau placeholder */
export default function DatasetSwitcher() {
  const analysis = useDatasetStore((s) => s.analysis);
  const clear = useDatasetStore((s) => s.clear);

  if (!analysis) {
    return (
      <span className="text-xs text-muted px-2 hidden sm:inline">
        Belum ada dataset
      </span>
    );
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-fg
            border border-line hover:border-fg-2 transition-colors max-w-[180px]"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Dataset aktif"
        >
          <FileText size={13} className="text-muted shrink-0" />
          <span className="truncate">{analysis.filename}</span>
          <ChevronDown size={12} className="text-muted shrink-0" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="center"
          sideOffset={6}
          className="z-50 min-w-[160px] bg-surface border border-line py-1"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          <div className="px-3 py-2 border-b border-line">
            <p className="text-xs font-medium text-fg truncate">{analysis.filename}</p>
            <p className="text-xs text-muted mt-0.5">
              {analysis.profile.rows.toLocaleString("id")} baris ·{" "}
              {analysis.profile.columns} kolom
            </p>
          </div>
          <DropdownMenu.Item
            onClick={clear}
            className="flex items-center gap-2 px-3 py-2 text-xs text-critical cursor-pointer
              hover:bg-critical-bg outline-none"
          >
            <X size={12} />
            Hapus dataset
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
