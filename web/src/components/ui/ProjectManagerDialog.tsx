import { useRef, useState } from "react";
import {
  Download,
  FolderKanban,
  FolderOpen,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { Dialog } from "./Dialog";
import Button from "./Button";
import { Input } from "./Input";
import StatusBadge from "./StatusBadge";
import {
  ACTIVE_SESSION_ID,
  useDatasetStore,
} from "../../lib/store/useDatasetStore";
import { useResearchStore } from "../../lib/store/useResearchStore";
import { useUiStore } from "../../lib/store/useUiStore";
import {
  localDb,
  useLiveQuery,
  type ProjectSnapshotEntry,
} from "../../lib/local/db";
import { formatInt } from "../../lib/format";

/** Project Manager VELA — setara ProjectRepository Desktop (simpan/muat sesi utuh ke IndexedDB atau .vela.json) */
export default function ProjectManagerDialog() {
  const open = useUiStore((s) => s.projectModalOpen);
  const setOpen = useUiStore((s) => s.setProjectModalOpen);
  const savedGapKeys = useUiStore((s) => s.savedGapKeys);
  const setSavedGapKeys = useUiStore((s) => s.setSavedGapKeys);
  const savedPapers = useUiStore((s) => s.savedPapers);
  const setSavedPapers = useUiStore((s) => s.setSavedPapers);
  const addToast = useUiStore((s) => s.addToast);

  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const cleanReport = useDatasetStore((s) => s.cleanReport);
  const mlEvaluation = useDatasetStore((s) => s.mlEvaluation);
  const restoreDatasetState = useDatasetStore((s) => s.restoreDatasetState);

  const research = useResearchStore((s) => s.result);
  const setResearch = useResearchStore((s) => s.setResult);
  const clearResearch = useResearchStore((s) => s.clear);

  const [projectName, setProjectName] = useState("");
  const [saving, setSaving] = useState(false);
  const importInputRef = useRef<HTMLInputElement>(null);

  const projects = useLiveQuery(
    async () => {
      const all = await localDb.projects
        .orderBy("updatedAt")
        .reverse()
        .limit(21)
        .toArray();
      return all.filter((p) => p.id !== ACTIVE_SESSION_ID).slice(0, 20);
    },
    [],
    [] as ProjectSnapshotEntry[]
  );

  const hasActiveSession = !!analysis || !!research;

  const buildCurrentSnapshot = async (
    customName?: string
  ): Promise<ProjectSnapshotEntry> => {
    const csvText = sourceFile ? await sourceFile.text() : null;
    const now = new Date().toISOString();
    const defaultLabel = analysis
      ? `Proyek — ${analysis.filename.replace(/\.[^.]+$/, "")}`
      : research
        ? `Riset — ${research.query}`
        : "Proyek Riset VELA";

    return {
      id: crypto.randomUUID(),
      name: (customName ?? projectName).trim() || defaultLabel,
      filename: analysis?.filename ?? "tanpa_dataset.csv",
      csvText,
      analysis,
      cleanReport,
      mlEvaluation,
      research,
      savedGapKeys,
      savedPapers,
      createdAt: now,
      updatedAt: now,
    };
  };

  const handleSaveLocal = async () => {
    if (!hasActiveSession) return;
    setSaving(true);
    try {
      const snap = await buildCurrentSnapshot();
      await localDb.projects.put(snap);
      setProjectName("");
      addToast(`Proyek “${snap.name}” disimpan di browser ini.`, "success");
    } catch {
      addToast("Gagal menyimpan proyek ke penyimpanan lokal.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleExportProjectFile = async (entry?: ProjectSnapshotEntry) => {
    try {
      const snap = entry ?? (await buildCurrentSnapshot());
      const payload = {
        vela_project_version: 1,
        exported_at: new Date().toISOString(),
        snapshot: snap,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const slug = snap.name
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "");
      a.href = url;
      a.download = `${slug || "proyek_vela"}.vela.json`;
      a.click();
      URL.revokeObjectURL(url);
      addToast("File proyek .vela.json berhasil diunduh.", "success");
    } catch {
      addToast("Gagal mengekspor file proyek.", "error");
    }
  };

  const applySnapshot = (snap: ProjectSnapshotEntry) => {
    const file =
      snap.csvText && snap.filename
        ? new File([snap.csvText], snap.filename, {
            type: "text/csv;charset=utf-8",
          })
        : null;

    restoreDatasetState({
      analysis: snap.analysis,
      sourceFile: file,
      cleanReport: snap.cleanReport ?? null,
      mlEvaluation: snap.mlEvaluation ?? null,
      analyzedAt: new Date(snap.updatedAt).toLocaleString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    });

    if (snap.research) {
      setResearch(snap.research);
    } else {
      clearResearch();
    }
    setSavedGapKeys(snap.savedGapKeys ?? []);
    if (snap.savedPapers) {
      setSavedPapers(snap.savedPapers);
    }
    setOpen(false);
    addToast(`Proyek “${snap.name}” berhasil dimuat.`, "success");
  };

  const handleImportProjectFile = async (file: File) => {
    try {
      const raw = JSON.parse(await file.text()) as {
        snapshot?: ProjectSnapshotEntry;
      } & Partial<ProjectSnapshotEntry>;
      const snap = (raw.snapshot ?? raw) as ProjectSnapshotEntry;
      if (!snap || (!snap.analysis && !snap.research)) {
        throw new Error("invalid");
      }
      const normalized: ProjectSnapshotEntry = {
        ...snap,
        id: snap.id || crypto.randomUUID(),
        name: snap.name || file.name.replace(/\.vela\.json$|\.json$/i, ""),
        updatedAt: new Date().toISOString(),
      };
      await localDb.projects.put(normalized);
      applySnapshot(normalized);
    } catch {
      addToast(
        "File proyek tidak valid. Gunakan file .vela.json dari VELA.",
        "error"
      );
    }
  };

  const handleDeleteProject = async (entry: ProjectSnapshotEntry) => {
    await localDb.projects.delete(entry.id);
    addToast(`Proyek “${entry.name}” dihapus.`, "info", {
      durationMs: 5000,
      action: {
        label: "Batalkan",
        onClick: () => {
          void localDb.projects.put(entry);
        },
      },
    });
  };

  return (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title="Manajemen Proyek Riset VELA"
      description="Simpan seluruh sesi kerja (dataset, analisis, evaluasi ML, dan literatur tersimpan) ke browser atau file portabel .vela.json."
      size="lg"
    >
      <div className="space-y-5 text-xs">
        {/* Simpan Sesi Aktif */}
        <div
          className="p-4 bg-subtle/60 border border-line space-y-3"
          style={{ borderRadius: "var(--radius-sm)" }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-fg flex items-center gap-1.5">
              <Save size={14} className="text-empiris" />
              Simpan Sesi Aktif Saat Ini
            </span>
            {hasActiveSession ? (
              <StatusBadge
                kind="empiris"
                label={[
                  analysis ? analysis.filename : null,
                  research ? `${research.papers.length} paper` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ) : (
              <span className="text-muted">Belum ada data/riset aktif</span>
            )}
          </div>

          {hasActiveSession ? (
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1">
                <Input
                  placeholder={
                    analysis
                      ? `Proyek — ${analysis.filename.replace(/\.[^.]+$/, "")}`
                      : "Nama proyek riset…"
                  }
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  aria-label="Nama proyek riset"
                />
              </div>
              <Button
                variant="primary"
                size="sm"
                icon={<Save size={13} />}
                loading={saving}
                onClick={() => void handleSaveLocal()}
              >
                Simpan di Browser
              </Button>
              <Button
                variant="secondary"
                size="sm"
                icon={<Download size={13} />}
                onClick={() => void handleExportProjectFile()}
              >
                Ekspor .vela.json
              </Button>
            </div>
          ) : (
            <p className="text-muted">
              Analisis dataset atau cari pustaka terlebih dahulu untuk menyimpan snapshot sesi baru, atau muat proyek yang sudah ada di bawah.
            </p>
          )}
        </div>

        {/* Daftar Proyek Tersimpan + Impor File */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-fg flex items-center gap-1.5">
              <FolderKanban size={14} className="text-literatur" />
              Proyek Tersimpan ({projects.length})
            </span>
            <Button
              variant="secondary"
              size="sm"
              icon={<Upload size={13} />}
              onClick={() => importInputRef.current?.click()}
            >
              Impor File .vela.json
            </Button>
          </div>

          <input
            ref={importInputRef}
            type="file"
            accept=".json,.vela.json"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportProjectFile(f);
              e.target.value = "";
            }}
          />

          {projects.length === 0 ? (
            <div
              className="p-6 text-center border border-dashed border-line text-muted"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              Belum ada proyek tersimpan di browser ini. Gunakan tombol{" "}
              <strong className="text-fg">Simpan di Browser</strong> atau{" "}
              <strong className="text-fg">Impor File .vela.json</strong>.
            </div>
          ) : (
            <div
              className="divide-y divide-line border border-line max-h-72 overflow-y-auto bg-surface"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              {projects.map((proj) => (
                <div
                  key={proj.id}
                  className="p-3 flex flex-wrap items-center justify-between gap-3 hover:bg-subtle/50 transition-colors"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-xs font-semibold text-fg truncate">
                      {proj.name}
                    </p>
                    <p className="text-[11px] text-muted tabular-nums">
                      {proj.analysis
                        ? `${proj.filename} (${formatInt(proj.analysis.profile.rows)}×${formatInt(proj.analysis.profile.columns)})`
                        : "Tanpa dataset"}
                      {proj.mlEvaluation ? " · ML diuji" : ""}
                      {proj.research
                        ? ` · ${formatInt(proj.research.papers.length)} paper`
                        : ""}{" "}
                      · {new Date(proj.updatedAt).toLocaleString("id-ID")}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      variant="empiris"
                      size="sm"
                      icon={<FolderOpen size={12} />}
                      onClick={() => applySnapshot(proj)}
                    >
                      Buka
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Download size={12} />}
                      title="Unduh sebagai .vela.json"
                      aria-label={`Ekspor ${proj.name}`}
                      onClick={() => void handleExportProjectFile(proj)}
                    />
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 size={12} />}
                      title="Hapus proyek"
                      aria-label={`Hapus ${proj.name}`}
                      onClick={() => void handleDeleteProject(proj)}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}
