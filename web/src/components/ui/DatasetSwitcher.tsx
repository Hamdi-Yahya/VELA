import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { useNavigate } from "react-router-dom";
import {
  FileSpreadsheet,
  ChevronDown,
  X,
  History,
  Upload,
  FolderKanban,
} from "lucide-react";
import {
  ACTIVE_SESSION_ID,
  useDatasetStore,
} from "../../lib/store/useDatasetStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { localDb, useLiveQuery } from "../../lib/local/db";
import { formatInt } from "../../lib/format";

/** Switcher dataset & akses cepat Manajemen Proyek di Header VELA */
export default function DatasetSwitcher() {
  const analysis = useDatasetStore((s) => s.analysis);
  const clear = useDatasetStore((s) => s.clear);
  const addToast = useUiStore((s) => s.addToast);
  const openProjects = useUiStore((s) => s.setProjectModalOpen);
  const navigate = useNavigate();

  const projectCount = useLiveQuery(
    async () => {
      const all = await localDb.projects.toArray();
      return all.filter((p) => p.id !== ACTIVE_SESSION_ID).length;
    },
    [],
    0
  );

  if (!analysis) {
    return (
      <button
        type="button"
        onClick={() => openProjects(true)}
        data-tour="project-switcher"
        className="vela-pressable inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-fg-2 hover:text-fg bg-surface border border-line hover:border-empiris-border cursor-pointer"
        style={{ borderRadius: "var(--radius-sm)" }}
        title="Buka atau impor proyek riset VELA (.vela.json)"
      >
        <FolderKanban size={13} strokeWidth={1.7} className="text-empiris shrink-0" />
        <span className="hidden sm:inline font-medium">Proyek</span>
        {projectCount > 0 && (
          <span
            className="text-[10.5px] font-semibold tabular-nums px-1.5 py-[2px] bg-empiris-bg text-empiris border border-empiris-border leading-none"
            style={{ borderRadius: 999 }}
          >
            {projectCount}
          </span>
        )}
      </button>
    );
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          data-tour="project-switcher"
          className="vela-pressable inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs text-fg bg-surface border border-line hover:border-empiris-border max-w-[118px] sm:max-w-[196px] lg:max-w-[250px] min-w-0 cursor-pointer"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Menu dataset & proyek aktif"
        >
          <FileSpreadsheet
            size={13}
            strokeWidth={1.7}
            className="text-empiris shrink-0"
          />
          <span className="truncate font-semibold">{analysis.filename}</span>
          <span className="hidden xl:inline text-muted tabular-nums shrink-0">
            · {formatInt(analysis.profile.rows)} baris
          </span>
          <ChevronDown size={12} strokeWidth={1.6} className="text-muted shrink-0" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-50 min-w-[238px] bg-surface border border-line p-1.5 vela-popover-content"
          style={{
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--popover-shadow)",
          }}
        >
          <div className="px-2.5 py-2 mb-1 border-b border-line">
            <p className="text-xs font-semibold text-fg truncate">
              {analysis.filename}
            </p>
            <p className="text-[11px] text-muted mt-0.5 tabular-nums">
              {formatInt(analysis.profile.rows)} baris ·{" "}
              {formatInt(analysis.profile.columns)} kolom
            </p>
          </div>

          <DropdownMenu.Item
            onClick={() => openProjects(true)}
            className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs text-fg hover:bg-subtle cursor-pointer outline-none font-medium"
            style={{ borderRadius: "var(--radius-xs)" }}
          >
            <span className="inline-flex items-center gap-2">
              <FolderKanban size={13} strokeWidth={1.7} className="text-empiris" />
              Simpan / Kelola Proyek…
            </span>
            {projectCount > 0 && (
              <span className="text-[10.5px] text-muted tabular-nums">
                {projectCount}
              </span>
            )}
          </DropdownMenu.Item>

          <DropdownMenu.Item
            onClick={() => navigate("/workspace?ganti=1")}
            className="flex items-center gap-2 px-2.5 py-2 text-xs text-fg-2 hover:text-fg hover:bg-subtle cursor-pointer outline-none"
            style={{ borderRadius: "var(--radius-xs)" }}
          >
            <Upload size={13} strokeWidth={1.6} />
            Ganti dataset…
          </DropdownMenu.Item>

          <DropdownMenu.Item
            onClick={() => navigate("/dataset#riwayat-versi")}
            className="flex items-center gap-2 px-2.5 py-2 text-xs text-fg-2 hover:text-fg hover:bg-subtle cursor-pointer outline-none"
            style={{ borderRadius: "var(--radius-xs)" }}
          >
            <History size={13} strokeWidth={1.6} />
            Lihat riwayat versi
          </DropdownMenu.Item>

          <DropdownMenu.Separator className="h-px bg-line my-1" />

          <DropdownMenu.Item
            onClick={() => {
              const name = analysis.filename;
              clear();
              addToast(`Dataset “${name}” dihapus dari sesi aktif.`, "info");
              navigate("/workspace");
            }}
            className="flex items-center gap-2 px-2.5 py-2 text-xs text-critical cursor-pointer hover:bg-critical-bg outline-none"
            style={{ borderRadius: "var(--radius-xs)" }}
          >
            <X size={13} strokeWidth={1.6} />
            Hapus dataset aktif
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
