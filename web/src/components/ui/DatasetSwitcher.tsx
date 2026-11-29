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
        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-fg-2 hover:text-fg bg-surface border border-line hover:border-empiris/50 transition-colors duration-[120ms] ease-out cursor-pointer"
        style={{ borderRadius: "var(--radius-sm)" }}
        title="Buka atau impor proyek riset VELA (.vela.json)"
      >
        <FolderKanban size={13} strokeWidth={1.6} className="text-empiris shrink-0" />
        <span className="hidden sm:inline">Proyek</span>
        {projectCount > 0 && (
          <span
            className="text-[10.5px] font-semibold tabular-nums px-1.5 py-0.5 bg-empiris-bg text-empiris leading-none"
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
          className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 text-xs text-fg bg-surface border border-line hover:border-empiris/60 transition-colors duration-[120ms] ease-out max-w-[118px] sm:max-w-[190px] lg:max-w-[240px] min-w-0 cursor-pointer"
          style={{ borderRadius: "var(--radius-sm)" }}
          aria-label="Menu dataset & proyek aktif"
        >
          <FileSpreadsheet
            size={13}
            strokeWidth={1.6}
            className="text-empiris shrink-0"
          />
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
          className="z-50 min-w-[230px] bg-surface border border-line py-1 vela-panel-enter"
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
            onClick={() => openProjects(true)}
            className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-fg hover:bg-subtle cursor-pointer outline-none font-medium"
          >
            <span className="inline-flex items-center gap-2">
              <FolderKanban size={13} strokeWidth={1.6} className="text-empiris" />
              Simpan / Kelola Proyek…
            </span>
            {projectCount > 0 && (
              <span className="text-[10.5px] text-muted tabular-nums">
                {projectCount}
              </span>
            )}
          </DropdownMenu.Item>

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
