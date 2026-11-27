import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Cpu, Play, CheckCircle2, ShieldAlert } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import ScoreBar from "../../components/ui/ScoreBar";
import StatusBadge from "../../components/ui/StatusBadge";
import Disclosure from "../../components/ui/Disclosure";
import { Dialog } from "../../components/ui/Dialog";
import { Checkbox, Select } from "../../components/ui/Input";
import JobProgress from "../../components/ui/JobProgress";
import ErrorState from "../../components/ui/ErrorState";
import Term from "../../components/ui/Term";
import { fetchMlReadiness, type MlReadinessResult } from "../../lib/api/analysis";
import { fetchMlCatalog, startMlEvaluation } from "../../lib/api/ml";
import { useJob } from "../../lib/api/jobs";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useUiStore } from "../../lib/store/useUiStore";
import { confidenceLabel } from "../../lib/summary";
import { formatInt, formatNumber, formatPercent } from "../../lib/format";
import type { MlEvaluationResult } from "../../lib/types.extra";

const METRIC_LABELS: Record<string, string> = {
  accuracy: "Akurasi",
  f1_score: "F1 Score",
  precision: "Precision",
  recall: "Recall",
  roc_auc: "ROC AUC",
  r2_score: "R²",
  rmse: "RMSE",
  mae: "MAE",
  silhouette_score: "Silhouette",
  calinski_harabasz_score: "Calinski-Harabasz",
  davies_bouldin_score: "Davies-Bouldin",
};

/** Halaman ML Intelligence — deteksi task, kesiapan ML, rekomendasi, uji model empiris, dan katalog */
export default function Ml() {
  const navigate = useNavigate();
  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const mlEvaluation = useDatasetStore((s) => s.mlEvaluation);
  const setMlEvaluation = useDatasetStore((s) => s.setMlEvaluation);
  const addToast = useUiStore((s) => s.addToast);

  const catalogQuery = useQuery({
    queryKey: ["ml-catalog"],
    queryFn: fetchMlCatalog,
    staleTime: Infinity,
  });

  const [evalDialogOpen, setEvalDialogOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<string>("");
  const [selectedTarget, setSelectedTarget] = useState<string>("");
  const [selectedMethods, setSelectedMethods] = useState<string[]>([]);
  const [testSize, setTestSize] = useState<string>("0.2");
  const [cvFolds, setCvFolds] = useState<string>("5");
  const [jobId, setJobId] = useState<string | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [catalogTaskFilter, setCatalogTaskFilter] = useState<string>("all");

  const [readiness, setReadiness] = useState<MlReadinessResult | null>(null);
  const [readinessBusy, setReadinessBusy] = useState(false);
  const [readinessError, setReadinessError] = useState<string | null>(null);

  const jobQuery = useJob<MlEvaluationResult>(jobId, (result) => {
    setMlEvaluation(result);
    setJobId(null);
    addToast("Evaluasi model ML selesai.", "success");
  });

  const openEvalDialog = () => {
    if (!analysis) return;
    const primary = analysis.ml_intelligence.task_detection.primary_task;
    const defaultTask = primary?.task || "binary_classification";
    const defaultTarget = primary?.target || analysis.column_names[analysis.column_names.length - 1] || "";
    const recs = analysis.ml_intelligence.recommendation.recommendations
      .slice(0, 3)
      .map((r) => r.method_id)
      .filter(Boolean);

    setSelectedTask(defaultTask);
    setSelectedTarget(defaultTarget);
    setSelectedMethods(recs);
    setEvalError(null);
    setEvalDialogOpen(true);
  };

  const handleStartEvaluation = async () => {
    if (!analysis || !sourceFile) return;
    setEvalError(null);
    try {
      const isUnsupervised =
        selectedTask === "clustering" || selectedTask === "anomaly_detection";
      const res = await startMlEvaluation({
        filename: analysis.filename,
        file: sourceFile,
        task: selectedTask,
        target: isUnsupervised ? undefined : selectedTarget,
        methods: selectedMethods,
        testSize: Number(testSize),
        cvFolds: Number(cvFolds),
      });
      setEvalDialogOpen(false);
      setJobId(res.job_id);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : "Gagal memulai evaluasi model.");
    }
  };

  const handleRunReadiness = async () => {
    if (!analysis || !sourceFile) return;
    setReadinessError(null);
    setReadinessBusy(true);
    try {
      const primary = analysis.ml_intelligence.task_detection.primary_task;
      const res = await fetchMlReadiness({
        filename: analysis.filename,
        file: sourceFile,
        target: primary?.target ?? undefined,
        task: primary?.task ?? undefined,
      });
      setReadiness(res);
    } catch (err) {
      setReadinessError(err instanceof Error ? err.message : "Gagal memeriksa kesiapan ML.");
    } finally {
      setReadinessBusy(false);
    }
  };

  const catalogMethods = useMemo(() => {
    if (!catalogQuery.data) return [];
    return Object.entries(catalogQuery.data.methods)
      .map(([id, m]) => ({ id, ...m }))
      .filter(
        (m) => catalogTaskFilter === "all" || m.suitable_tasks.includes(catalogTaskFilter)
      );
  }, [catalogQuery.data, catalogTaskFilter]);

  if (!analysis) {
    return (
      <div className="space-y-6">
        <PageHeader
          overline="Model"
          title="ML Intelligence"
          lead="Deteksi task ML yang sesuai, audit kesiapan pemodelan, uji model nyata, dan lihat katalog algoritma."
        />
        <EmptyState
          icon={<Cpu size={28} />}
          title="Belum ada dataset"
          description="Unggah dataset CSV di halaman Overview agar DORA dapat mendeteksi task ML dan menguji model."
          action={{ label: "Ke Overview", onClick: () => navigate("/") }}
        />
      </div>
    );
  }

  const { task_detection, recommendation } = analysis.ml_intelligence;
  const primary = task_detection.primary_task;
  const evalResults = mlEvaluation?.evaluation?.results ?? [];
  const bestMethodId = mlEvaluation?.best_method?.method_id;

  return (
    <div className="space-y-8">
      <PageHeader
        overline="Model"
        title="ML Intelligence"
        lead={`Deteksi tugas, audit kesiapan pemodelan, dan pengujian model machine learning untuk ${analysis.filename}.`}
        actions={
          sourceFile ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                icon={<ShieldAlert size={13} />}
                loading={readinessBusy}
                onClick={handleRunReadiness}
              >
                Audit Kesiapan ML
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Play size={13} />}
                onClick={openEvalDialog}
                disabled={!!jobId}
              >
                Uji Model pada Data Saya
              </Button>
            </>
          ) : undefined
        }
      />

      {!sourceFile && (
        <Card padding="sm" className="text-xs text-fg-2 bg-subtle">
          Mode pratinjau hanya menampilkan estimasi awal. Unggah file CSV asli di Overview untuk menjalankan audit kesiapan ML dan pelatihan model nyata.
        </Card>
      )}

      {jobId && (
        <JobProgress
          job={jobQuery.data}
          jobId={jobId}
          onCancelled={() => setJobId(null)}
        />
      )}

      {jobQuery.data?.status === "failed" && (
        <ErrorState
          title="Evaluasi model gagal"
          reason={jobQuery.data.error || "Terjadi kesalahan saat melatih model."}
          onRetry={openEvalDialog}
        />
      )}

      {readinessError && <ErrorState title="Audit kesiapan ML gagal" reason={readinessError} />}

      {/* Audit Kesiapan ML */}
      {readiness && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-fg">Audit Kesiapan ML (Pre-Modeling)</h2>
              <p className="text-xs text-fg-2 mt-0.5">{readiness.summary_note}</p>
            </div>
            <StatusBadge
              kind={readiness.leakage.status === "Issue" ? "critical" : readiness.leakage.status === "Warning" ? "warning" : "good"}
              label={readiness.problem_definition.summary}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card padding="md" className="space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-fg">Kebocoran Data (Data Leakage)</h3>
              <p className="text-fg-2">{readiness.leakage.summary}</p>
              {readiness.leakage.items?.length > 0 && (
                <ul className="space-y-1 text-critical">
                  {readiness.leakage.items.map((item, i) => (
                    <li key={i}>• <span className="font-mono">{item.column}</span>: {item.reason}</li>
                  ))}
                </ul>
              )}
            </Card>

            <Card padding="md" className="space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-fg">Keseimbangan Kelas</h3>
              <p className="text-fg-2">{readiness.class_balance.summary}</p>
              {readiness.class_balance.applicable && readiness.class_balance.classes.length > 0 && (
                <ul className="space-y-1">
                  {readiness.class_balance.classes.slice(0, 6).map((c) => (
                    <li key={c.label} className="flex justify-between tabular-nums">
                      <span>{c.label}</span>
                      <span className="text-muted">
                        {formatInt(c.count)} ({formatPercent(c.percentage)})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card padding="md" className="space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-fg">Saran Split & Preprocessing</h3>
              <p className="text-fg-2">{readiness.split.summary}</p>
              <p className="text-fg-2">{readiness.preprocessing.summary}</p>
              {readiness.preprocessing.recommendations?.slice(0, 4).map((rec, i) => (
                <p key={i} className="text-muted">• {rec}</p>
              ))}
            </Card>

            <Card padding="md" className="space-y-2 text-xs">
              <h3 className="text-sm font-semibold text-fg">Tipe Kolom & Fitur</h3>
              <p className="text-fg-2">{readiness.data_types.summary}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {readiness.data_types.columns.slice(0, 12).map((col) => (
                  <span key={col.column} className="px-2 py-0.5 bg-subtle border border-line font-mono text-[11px]" style={{ borderRadius: "var(--radius-sm)" }}>
                    {col.column}: {col.detected_type}
                  </span>
                ))}
              </div>
            </Card>
          </div>

          <Disclosure expandLabel="Lihat checklist 15 tahap pipeline ML" collapseLabel="Tutup checklist">
            <Card padding="md">
              <div className="divide-y divide-line text-xs">
                {readiness.pipeline_checklist.map((step) => (
                  <div key={step.stage} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-fg">{step.stage}</p>
                      <p className="text-muted">{step.details}</p>
                    </div>
                    <StatusBadge
                      kind={step.status === "Done" ? "good" : step.status === "Recommended" ? "warning" : "info"}
                      label={step.status}
                    />
                  </div>
                ))}
              </div>
            </Card>
          </Disclosure>
        </section>
      )}

      {/* Hasil Uji Model Nyata */}
      {mlEvaluation && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-fg">Hasil Uji Model Empiris</h2>
              <p className="text-xs text-fg-2 mt-0.5">
                {mlEvaluation.evaluation.message ||
                  `Task: ${mlEvaluation.primary_task?.label || mlEvaluation.primary_task?.task || "—"} · Validasi: ${mlEvaluation.evaluation.validation || "K-Fold"}`}
              </p>
            </div>
            {mlEvaluation.best_method && (
              <StatusBadge
                kind="good"
                label={`Terbaik: ${mlEvaluation.best_method.method}`}
              />
            )}
          </div>

          {evalResults.length > 0 ? (
            <div className="border border-line bg-surface overflow-x-auto" style={{ borderRadius: "var(--radius-md)" }}>
              <table className="w-full text-xs border-collapse text-left">
                <thead className="bg-subtle border-b border-line">
                  <tr>
                    <th className="px-4 py-2.5 font-medium text-fg-2">Peringkat</th>
                    <th className="px-4 py-2.5 font-medium text-fg-2">Metode</th>
                    <th className="px-4 py-2.5 font-medium text-fg-2">Metrik Evaluasi</th>
                    <th className="px-4 py-2.5 font-medium text-fg-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {evalResults.map((item, idx) => {
                    const isBest = item.method_id === bestMethodId || idx === 0;
                    return (
                      <tr key={item.method_id} className={isBest ? "bg-subtle/60" : ""}>
                        <td className="px-4 py-3 font-semibold tabular-nums text-fg">
                          #{idx + 1}
                        </td>
                        <td className="px-4 py-3 font-medium text-fg">
                          <div className="flex items-center gap-2">
                            <span>{item.method || item.method_id}</span>
                            {isBest && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 bg-inverse text-on-inverse" style={{ borderRadius: "var(--radius-sm)" }}>
                                <CheckCircle2 size={10} /> Terbaik
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                            {Object.entries(item.metrics || {}).map(([k, v]) => (
                              <span key={k} className="text-fg-2">
                                <span className="text-muted">{METRIC_LABELS[k] ?? k}: </span>
                                <strong className="text-fg">
                                  {typeof v === "number" ? formatNumber(v, 3) : String(v)}
                                </strong>
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted">
                          {item.error ? (
                            <span className="text-critical">{item.error}</span>
                          ) : (
                            item.validation || "Selesai"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Card padding="md">
              <p className="text-sm text-fg-2">
                {mlEvaluation.evaluation.message || "Tidak ada model yang berhasil dievaluasi."}
              </p>
            </Card>
          )}
        </section>
      )}

      {/* Seksi 1: Deteksi Task */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="lg" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-fg">Tugas yang terdeteksi</h2>
            <StatusBadge kind="info" label="Estimasi awal" />
          </div>
          {primary ? (
            <>
              <p className="text-lg font-semibold text-fg">
                {primary.label || primary.task}
              </p>
              <p className="text-xs text-fg-2">
                {primary.target ? (
                  <>
                    Kandidat <Term id="target">target</Term>:{" "}
                    <span className="font-mono font-semibold text-fg">{primary.target}</span> ·{" "}
                  </>
                ) : null}
                {confidenceLabel(primary.score)}
              </p>
              {primary.reasons?.length ? (
                <ul className="list-disc list-inside text-xs text-fg-2 space-y-1 pt-1">
                  {primary.reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-fg-2">
              {task_detection.message || "Belum ada task utama yang terdeteksi."}
            </p>
          )}
        </Card>

        <Card padding="lg" className="space-y-3">
          <h2 className="text-base font-semibold text-fg">Alternatif tugas lain</h2>
          {task_detection.tasks.length ? (
            <div className="space-y-3">
              {task_detection.tasks.slice(0, 4).map((t) => (
                <ScoreBar
                  key={t.task}
                  value={t.score ?? 0}
                  label={`${t.label || t.task}${t.target ? ` (${t.target})` : ""}`}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Tidak ada kandidat tugas alternatif.</p>
          )}
        </Card>
      </section>

      {/* Seksi 2: Rekomendasi Metode */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-fg">Rekomendasi metode</h2>
          <p className="text-xs text-fg-2 mt-0.5">{recommendation.message}</p>
        </div>

        <div className="space-y-3">
          {recommendation.recommendations.map((rec, index) => (
            <Card key={rec.method_id} padding="md" className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-semibold text-muted tabular-nums w-5">
                    #{index + 1}
                  </span>
                  <h3 className="text-sm font-semibold text-fg">{rec.method}</h3>
                  {rec.category && <StatusBadge kind="info" label={rec.category} />}
                </div>
                {rec.score !== undefined && (
                  <span className="text-xs font-medium text-fg tabular-nums">
                    {confidenceLabel(rec.score)}
                  </span>
                )}
              </div>
              {rec.score !== undefined && <ScoreBar value={rec.score} showValue={false} />}
              {rec.description && (
                <p className="text-xs text-fg-2 leading-relaxed">{rec.description}</p>
              )}
            </Card>
          ))}
        </div>
      </section>

      {/* Seksi 3: Katalog Lengkap */}
      <section className="space-y-3">
        <Disclosure expandLabel="Buka katalog lengkap semua metode ML" collapseLabel="Tutup katalog">
          <Card padding="md" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-fg">Katalog algoritma DORA</h2>
                <p className="text-xs text-muted">Daftar metode yang tersedia beserta tugas yang cocok.</p>
              </div>
              {catalogQuery.data && (
                <div className="w-56">
                  <Select
                    label="Filter tugas"
                    value={catalogTaskFilter}
                    onChange={(e) => setCatalogTaskFilter(e.target.value)}
                    options={[
                      { value: "all", label: "Semua tugas" },
                      ...catalogQuery.data.tasks.map((t) => ({ value: t.id, label: t.label })),
                    ]}
                  />
                </div>
              )}
            </div>

            <div className="divide-y divide-line border-t border-line">
              {catalogMethods.map((m) => (
                <div key={m.id} className="py-3 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-fg">{m.name}</span>
                    {m.category && <StatusBadge kind="info" label={m.category} />}
                  </div>
                  <p className="text-xs text-fg-2">{m.description}</p>
                </div>
              ))}
            </div>
          </Card>
        </Disclosure>
      </section>

      {/* Dialog Opsi Uji Model */}
      <Dialog
        open={evalDialogOpen}
        onClose={() => setEvalDialogOpen(false)}
        title="Uji model pada dataset aktif"
        description="Pilih jenis tugas, kolom target, dan hingga 5 metode untuk dilatih dengan validasi silang."
        size="md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Jenis tugas ML"
              value={selectedTask}
              onChange={(e) => setSelectedTask(e.target.value)}
              options={[
                { value: "binary_classification", label: "Klasifikasi Biner" },
                { value: "multiclass_classification", label: "Klasifikasi Multi-kelas" },
                { value: "regression", label: "Regresi" },
                { value: "clustering", label: "Clustering (Tanpa target)" },
                { value: "anomaly_detection", label: "Deteksi Anomali (Tanpa target)" },
              ]}
            />

            {selectedTask !== "clustering" && selectedTask !== "anomaly_detection" && (
              <Select
                label="Kolom target"
                value={selectedTarget}
                onChange={(e) => setSelectedTarget(e.target.value)}
                options={analysis.column_names.map((c) => ({ value: c, label: c }))}
              />
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Porsi data uji"
              value={testSize}
              onChange={(e) => setTestSize(e.target.value)}
              options={[
                { value: "0.15", label: "15%" },
                { value: "0.2", label: "20% (Standar)" },
                { value: "0.25", label: "25%" },
                { value: "0.3", label: "30%" },
              ]}
            />
            <Select
              label="Lipatan K-Fold"
              value={cvFolds}
              onChange={(e) => setCvFolds(e.target.value)}
              options={[
                { value: "3", label: "3-Fold" },
                { value: "5", label: "5-Fold (Standar)" },
                { value: "10", label: "10-Fold" },
              ]}
            />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-fg">
              Pilih metode ({selectedMethods.length}/5 dipilih, kosongkan untuk otomatis)
            </p>
            <div className="max-h-40 overflow-y-auto border border-line p-3 space-y-2" style={{ borderRadius: "var(--radius-sm)" }}>
              {recommendation.recommendations.map((rec) => {
                const checked = selectedMethods.includes(rec.method_id);
                return (
                  <Checkbox
                    key={rec.method_id}
                    label={`${rec.method}${rec.category ? ` (${rec.category})` : ""}`}
                    checked={checked}
                    disabled={!checked && selectedMethods.length >= 5}
                    onChange={(e) =>
                      setSelectedMethods((prev) =>
                        e.target.checked
                          ? [...prev, rec.method_id]
                          : prev.filter((id) => id !== rec.method_id)
                      )
                    }
                  />
                );
              })}
            </div>
          </div>

          {evalError && <p className="text-xs text-critical">{evalError}</p>}

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button variant="ghost" size="sm" onClick={() => setEvalDialogOpen(false)}>
              Batal
            </Button>
            <Button variant="primary" size="sm" onClick={handleStartEvaluation}>
              Mulai Uji Model
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
