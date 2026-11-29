import { useCallback, useEffect, useState } from "react";
import {
  Database,
  Download,
  FolderPlus,
  History,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import StatusBadge from "../../components/ui/StatusBadge";
import { Input, Select } from "../../components/ui/Input";
import {
  createServerProject,
  deleteServerProject,
  listServerProjects,
  listServerProjectVersions,
  rollbackServerProjectVersion,
  saveServerProjectVersion,
  type ServerDatasetVersion,
  type ServerProjectSummary,
} from "../../lib/api/versions";
import { useUiStore } from "../../lib/store/useUiStore";
import { formatInt } from "../../lib/format";

const API_BASE = (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

interface ServerVersionsPanelProps {
  datasetName: string;
  sourceFile: File | null;
  onRestoreCsv: (csvText: string, filename: string) => Promise<void>;
}

/**
 * Panel Versi Dataset Server SQLite (Paritas Desktop `ProjectRepository` + `DatasetVersionManager`).
 * Menyimpan snapshot CSV, menampilkan jejak transformasi, mendukung rollback vN, dan unduh CSV dari server.
 */
export default function ServerVersionsPanel({
  datasetName,
  sourceFile,
  onRestoreCsv,
}: ServerVersionsPanelProps) {
  const addToast = useUiStore((s) => s.addToast);

  const [projects, setProjects] = useState<ServerProjectSummary[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(
    null
  );
  const [versions, setVersions] = useState<ServerDatasetVersion[]>([]);
  const [trailCount, setTrailCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [offlineMsg, setOfflineMsg] = useState<string | null>(null);

  const [newProjectName, setNewProjectName] = useState("");
  const [snapshotLabel, setSnapshotLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [rollingBackVer, setRollingBackVer] = useState<number | null>(null);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setOfflineMsg(null);
    try {
      const res = await listServerProjects();
      setProjects(res.projects);
      setSelectedProjectId((prev) => {
        if (prev && res.projects.some((p) => p.id === prev)) return prev;
        return res.projects[0]?.id ?? null;
      });
    } catch (err) {
      setOfflineMsg(
        err instanceof Error
          ? err.message
          : "Server versioning SQLite belum tersedia."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadVersions = useCallback(async (projectId: number) => {
    try {
      const res = await listServerProjectVersions(projectId);
      setVersions(res.versions);
      setTrailCount(res.trail.length);
    } catch {
      setVersions([]);
      setTrailCount(0);
    }
  }, []);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (selectedProjectId !== null) {
      void loadVersions(selectedProjectId);
    } else {
      setVersions([]);
      setTrailCount(0);
    }
  }, [selectedProjectId, loadVersions]);

  const handleCreateProject = async () => {
    const name =
      newProjectName.trim() ||
      `Proyek ${datasetName.replace(/\.[^.]+$/, "")}`;
    setSaving(true);
    try {
      const csvText = sourceFile ? await sourceFile.text() : undefined;
      const res = await createServerProject({
        name,
        dataset_name: datasetName,
        csv_text: csvText,
      });
      setNewProjectName("");
      addToast(
        `Proyek server “${res.project.name}” dibuat${res.initial_version ? " dengan snapshot v0" : ""}.`,
        "success"
      );
      await loadProjects();
      setSelectedProjectId(res.project.id);
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal membuat proyek server.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSnapshot = async () => {
    if (selectedProjectId === null) {
      addToast("Pilih atau buat proyek server terlebih dahulu.", "warning");
      return;
    }
    if (!sourceFile) {
      addToast("Tidak ada file dataset aktif untuk disimpan.", "warning");
      return;
    }
    setSaving(true);
    try {
      const csvText = await sourceFile.text();
      const label =
        snapshotLabel.trim() ||
        `Snapshot ${new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`;
      const res = await saveServerProjectVersion(selectedProjectId, {
        csv_text: csvText,
        label,
        operation: "web_snapshot",
      });
      setSnapshotLabel("");
      addToast(`Versi v${res.version.version} disimpan di server.`, "success");
      await loadVersions(selectedProjectId);
      await loadProjects();
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal menyimpan snapshot versi.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRollback = async (version: number) => {
    if (selectedProjectId === null) return;
    setRollingBackVer(version);
    try {
      const res = await rollbackServerProjectVersion(selectedProjectId, version);
      await onRestoreCsv(
        res.csv_text,
        `${datasetName.replace(/\.csv$/i, "")}_v${version}.csv`
      );
      addToast(`Rollback server ke versi v${version} selesai.`, "success");
      await loadVersions(selectedProjectId);
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal rollback versi di server.",
        "error"
      );
    } finally {
      setRollingBackVer(null);
    }
  };

  const handleDeleteProject = async () => {
    if (selectedProjectId === null) return;
    try {
      await deleteServerProject(selectedProjectId);
      addToast("Proyek server dihapus.", "info");
      setSelectedProjectId(null);
      await loadProjects();
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : "Gagal menghapus proyek server.",
        "error"
      );
    }
  };

  return (
    <Card padding="md" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold text-fg flex items-center gap-2">
            <Database size={15} className="text-empiris" />
            Manajer Proyek & Versi Dataset Server (SQLite Desktop Engine)
          </h3>
          <p className="text-xs text-muted">
            Simpan snapshot CSV lintas sesi di database server, telusuri jejak transformasi, dan rollback instan ke versi mana pun.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          loading={loading}
          icon={<RefreshCw size={12} />}
          onClick={() => void loadProjects()}
        >
          Segarkan
        </Button>
      </div>

      {offlineMsg ? (
        <p className="text-xs text-warning">
          Versioning server tidak aktif ({offlineMsg}). Riwayat lokal browser di atas tetap berjalan normal.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="Buat Proyek Server Baru (+ Simpan v0)"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder={`Proyek ${datasetName.replace(/\.[^.]+$/, "")}`}
                />
              </div>
              <Button
                variant="secondary"
                size="sm"
                loading={saving}
                icon={<FolderPlus size={13} />}
                onClick={() => void handleCreateProject()}
              >
                Buat
              </Button>
            </div>

            {projects.length > 0 && (
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Select
                    label="Proyek Server Aktif"
                    value={selectedProjectId ? String(selectedProjectId) : ""}
                    onChange={(e) =>
                      setSelectedProjectId(
                        e.target.value ? Number(e.target.value) : null
                      )
                    }
                    options={projects.map((p) => ({
                      value: String(p.id),
                      label: `${p.name} (${p.version_count} versi)`,
                    }))}
                  />
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={<Trash2 size={13} />}
                  onClick={() => void handleDeleteProject()}
                  aria-label="Hapus proyek server"
                />
              </div>
            )}
          </div>

          {selectedProjectId !== null && (
            <div className="space-y-3 pt-2 border-t border-line">
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[200px]">
                  <Input
                    label="Simpan Dataset Aktif sebagai Versi Baru"
                    value={snapshotLabel}
                    onChange={(e) => setSnapshotLabel(e.target.value)}
                    placeholder="Mis. Setelah imputasi median & hapus duplikat"
                  />
                </div>
                <Button
                  variant="empiris"
                  size="sm"
                  loading={saving}
                  disabled={!sourceFile}
                  icon={<Save size={13} />}
                  onClick={() => void handleSaveSnapshot()}
                >
                  Simpan Versi Server
                </Button>
              </div>

              <div className="flex items-center justify-between text-xs text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <History size={12} />
                  {formatInt(versions.length)} versi tersimpan ·{" "}
                  {formatInt(trailCount)} catatan jejak transformasi
                </span>
              </div>

              {versions.length === 0 ? (
                <p className="text-xs text-muted py-2">
                  Proyek ini belum memiliki versi CSV. Klik “Simpan Versi Server” untuk membuat v0.
                </p>
              ) : (
                <div className="divide-y divide-line border border-line" style={{ borderRadius: "var(--radius-sm)" }}>
                  {versions.map((v) => (
                    <div
                      key={v.id}
                      className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-semibold text-fg">
                            v{v.version}
                          </span>
                          <span className="font-medium text-fg">{v.label}</span>
                          {v.is_current && (
                            <StatusBadge kind="empiris" label="Aktif" />
                          )}
                        </div>
                        <p className="text-muted text-[11px]">
                          {formatInt(v.row_count)} baris ×{" "}
                          {formatInt(v.column_count)} kolom · {v.created_at}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="secondary"
                          size="sm"
                          loading={rollingBackVer === v.version}
                          icon={<RotateCcw size={12} />}
                          onClick={() => void handleRollback(v.version)}
                        >
                          Rollback & Muat
                        </Button>
                        <a
                          href={`${API_BASE}/api/projects/${selectedProjectId}/versions/${v.version}/download`}
                          download
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-line bg-surface hover:bg-subtle text-fg text-xs font-medium"
                          style={{ borderRadius: "var(--radius-sm)" }}
                        >
                          <Download size={12} />
                          CSV
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </Card>
  );
}
