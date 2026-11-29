import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import Card from "../../../components/ui/Card";
import Button from "../../../components/ui/Button";
import ErrorState from "../../../components/ui/ErrorState";
import { Select } from "../../../components/ui/Input";
import StatusBadge from "../../../components/ui/StatusBadge";
import {
  runInferentialTest,
  type InferentialResult,
} from "../../../lib/api/analysis";
import { formatInt, formatNumber } from "../../../lib/format";
import type { DatasetAnalysis } from "../../../lib/types";

const INFERENTIAL_TESTS = [
  { id: "shapiro", label: "Shapiro-Wilk (Uji Normalitas)", mode: "single_num" },
  { id: "anderson", label: "Anderson-Darling (Uji Normalitas)", mode: "single_num" },
  { id: "welch_t", label: "Welch Independent t-test (2 Kelompok)", mode: "group" },
  { id: "mann_whitney", label: "Mann-Whitney U (2 Kelompok Non-parametrik)", mode: "group" },
  { id: "anova", label: "One-way ANOVA (≥3 Kelompok)", mode: "group" },
  { id: "welch_anova", label: "Welch ANOVA (≥3 Kelompok)", mode: "group" },
  { id: "kruskal", label: "Kruskal-Wallis (≥3 Kelompok Non-parametrik)", mode: "group" },
  { id: "levene", label: "Levene Test (Kesamaan Varians)", mode: "group" },
  { id: "bartlett", label: "Bartlett Test (Kesamaan Varians)", mode: "group" },
  { id: "paired_t", label: "Paired t-test (2 Kolom Berpasangan)", mode: "pair_num" },
  { id: "wilcoxon", label: "Wilcoxon Signed-Rank (Berpasangan)", mode: "pair_num" },
  { id: "chi_square", label: "Chi-Square (Asosiasi 2 Kategori)", mode: "pair_cat" },
  { id: "fisher", label: "Fisher Exact Test (Tabel 2×2 Kategori)", mode: "pair_cat" },
  { id: "pearson", label: "Korelasi Pearson (Linear)", mode: "pair_num" },
  { id: "spearman", label: "Korelasi Spearman (Peringkat)", mode: "pair_num" },
  { id: "kendall", label: "Korelasi Kendall Tau-b", mode: "pair_num" },
] as const;

interface InferentialPillarProps {
  analysis: DatasetAnalysis;
  sourceFile: File | null;
  numericColumns: string[];
  categoricalColumns: string[];
}

/** Pilar 4 Analisis VELA: Uji Hipotesis Inferensial (16 metode + audit asumsi) */
export default function InferentialPillar({
  analysis,
  sourceFile,
  numericColumns,
  categoricalColumns,
}: InferentialPillarProps) {
  const [infTest, setInfTest] = useState<string>("shapiro");
  const [infCol1, setInfCol1] = useState("");
  const [infCol2, setInfCol2] = useState("");
  const [infGroupCol, setInfGroupCol] = useState("");
  const [infLoading, setInfLoading] = useState(false);
  const [infError, setInfError] = useState<string | null>(null);
  const [infResult, setInfResult] = useState<InferentialResult | null>(null);

  const currentTestMeta = INFERENTIAL_TESTS.find((t) => t.id === infTest);

  const resolveColumnsForTest = (
    testId: string,
    curCol1: string,
    curCol2: string,
    curGroup: string
  ) => {
    const meta = INFERENTIAL_TESTS.find((t) => t.id === testId);
    const numPool = numericColumns.length ? numericColumns : analysis.column_names;
    const catPool = categoricalColumns.length ? categoricalColumns : analysis.column_names;
    const primaryPool = meta?.mode === "pair_cat" ? catPool : numPool;

    let col1 = primaryPool.includes(curCol1) ? curCol1 : primaryPool[0] || "";
    let col2 = curCol2;
    let grp = catPool.includes(curGroup) ? curGroup : catPool[0] || "";

    if (meta?.mode === "pair_num" || meta?.mode === "pair_cat") {
      if (!primaryPool.includes(col2) || col2 === col1) {
        col2 = primaryPool.find((c) => c !== col1) || primaryPool[0] || "";
      }
    }

    if (meta?.mode === "group" && grp === col1 && catPool.length > 1) {
      grp = catPool.find((c) => c !== col1) || grp;
    }

    return { col1, col2, grp };
  };

  useEffect(() => {
    const resolved = resolveColumnsForTest(infTest, infCol1, infCol2, infGroupCol);
    if (resolved.col1 !== infCol1) setInfCol1(resolved.col1);
    if (resolved.col2 !== infCol2) setInfCol2(resolved.col2);
    if (resolved.grp !== infGroupCol) setInfGroupCol(resolved.grp);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [analysis.column_names, numericColumns, categoricalColumns, infTest]);

  useEffect(() => {
    setInfResult(null);
    setInfError(null);
  }, [
    analysis.filename,
    analysis.profile.rows,
    analysis.profile.missing_values,
    analysis.profile.duplicate_rows,
  ]);

  const handleRunInferential = async () => {
    if (!sourceFile) return;
    setInfError(null);
    setInfLoading(true);
    try {
      const res = await runInferentialTest({
        filename: analysis.filename,
        file: sourceFile,
        test: infTest,
        column: infCol1,
        secondColumn:
          currentTestMeta?.mode === "pair_num" ||
          currentTestMeta?.mode === "pair_cat"
            ? infCol2
            : undefined,
        groupColumn:
          currentTestMeta?.mode === "group" ? infGroupCol : undefined,
      });
      setInfResult(res);
    } catch (err) {
      setInfError(
        err instanceof Error ? err.message : "Uji inferensial gagal dijalankan."
      );
    } finally {
      setInfLoading(false);
    }
  };

  return (
    <div className="space-y-5 vela-panel-enter">
      <p className="text-sm text-fg-2">
        Jalankan 16 uji hipotesis statistik (normalitas, uji beda 2 kelompok,
        ANOVA/Kruskal, varians, berpasangan, Chi-square/Fisher, dan korelasi)
        lengkap dengan pemeriksaan asumsi otomatis.
      </p>

      {!sourceFile ? (
        <Card padding="md">
          <p className="text-xs text-fg-2">
            Unggah file CSV asli di halaman Overview untuk menjalankan uji
            statistik inferensial secara langsung pada dataset.
          </p>
        </Card>
      ) : (
        <Card
          padding="md"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto] gap-3 items-end"
        >
          <Select
            label="Pilih uji statistik"
            value={infTest}
            onChange={(e) => {
              const nextTest = e.target.value;
              const resolved = resolveColumnsForTest(
                nextTest,
                infCol1,
                infCol2,
                infGroupCol
              );
              setInfTest(nextTest);
              setInfCol1(resolved.col1);
              setInfCol2(resolved.col2);
              setInfGroupCol(resolved.grp);
              setInfError(null);
            }}
            options={INFERENTIAL_TESTS.map((t) => ({
              value: t.id,
              label: t.label,
            }))}
          />

          <Select
            label={
              currentTestMeta?.mode === "pair_cat"
                ? "Kolom Kategori 1"
                : "Kolom Utama"
            }
            value={infCol1}
            onChange={(e) => setInfCol1(e.target.value)}
            options={(currentTestMeta?.mode === "pair_cat"
              ? categoricalColumns.length
                ? categoricalColumns
                : analysis.column_names
              : numericColumns.length
                ? numericColumns
                : analysis.column_names
            ).map((c) => ({ value: c, label: c }))}
          />

          {currentTestMeta?.mode === "group" && (
            <Select
              label="Kolom Kelompok"
              value={infGroupCol}
              onChange={(e) => setInfGroupCol(e.target.value)}
              options={(categoricalColumns.length
                ? categoricalColumns
                : analysis.column_names
              ).map((c) => ({
                value: c,
                label: c,
              }))}
            />
          )}

          {(currentTestMeta?.mode === "pair_num" ||
            currentTestMeta?.mode === "pair_cat") && (
            <Select
              label={
                currentTestMeta.mode === "pair_cat"
                  ? "Kolom Kategori 2"
                  : "Kolom Kedua"
              }
              value={infCol2}
              onChange={(e) => setInfCol2(e.target.value)}
              options={(currentTestMeta.mode === "pair_cat"
                ? categoricalColumns.length
                  ? categoricalColumns
                  : analysis.column_names
                : numericColumns.length
                  ? numericColumns
                  : analysis.column_names
              ).map((c) => ({ value: c, label: c }))}
            />
          )}

          <Button
            variant="primary"
            icon={<Play size={13} />}
            loading={infLoading}
            onClick={handleRunInferential}
          >
            Jalankan Uji
          </Button>
        </Card>
      )}

      {infError && (
        <ErrorState title="Uji inferensial gagal" reason={infError} />
      )}

      {infResult && (
        <Card
          padding="lg"
          tone={
            infResult.status === "ERROR"
              ? "critical"
              : infResult.status === "NOT_EVALUABLE"
                ? "warning"
                : "empiris"
          }
          className="space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h3 className="text-base font-semibold text-fg">
                {infResult.test_name}
              </h3>
              <p className="text-xs text-muted">
                Variabel: {infResult.variables.join(", ") || "—"} · n ={" "}
                {formatInt(infResult.sample_size)}
              </p>
            </div>
            {infResult.status === "NOT_EVALUABLE" ? (
              <StatusBadge kind="warning" label="Tidak dapat dievaluasi" />
            ) : (
              infResult.decision && (
                <StatusBadge
                  kind={infResult.decision === "TOLAK_H0" ? "good" : "info"}
                  label={
                    infResult.decision === "TOLAK_H0"
                      ? infResult.p_value !== null && infResult.p_value !== undefined
                        ? "Tolak H0 (p < 0,05)"
                        : "Tolak H0 (α = 0,05)"
                      : "Gagal Menolak H0"
                  }
                />
              )
            )}
          </div>

          {infResult.status === "ERROR" || infResult.status === "NOT_EVALUABLE" ? (
            <p
              className={
                infResult.status === "ERROR"
                  ? "text-xs text-critical leading-relaxed"
                  : "text-xs text-fg-2 leading-relaxed"
              }
            >
              {infResult.message ||
                "Statistik uji tidak dapat dihitung pada kolom terpilih."}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                <div
                  className="p-3 bg-subtle border border-line"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <p className="text-muted">Statistik Uji</p>
                  <p className="font-semibold text-fg mt-0.5">
                    {formatNumber(infResult.statistic, 4)}
                  </p>
                </div>
                <div
                  className="p-3 bg-subtle border border-line"
                  style={{ borderRadius: "var(--radius-sm)" }}
                >
                  <p className="text-muted">p-value</p>
                  <p className="font-semibold text-fg mt-0.5">
                    {infResult.p_value !== null &&
                    infResult.p_value !== undefined
                      ? infResult.p_value < 0.0001
                        ? infResult.p_value.toExponential(2)
                        : formatNumber(infResult.p_value, 4)
                      : "—"}
                  </p>
                </div>
                {infResult.effect_size && (
                  <div
                    className="p-3 bg-subtle border border-line"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    <p className="text-muted">{infResult.effect_size.name}</p>
                    <p className="font-semibold text-fg mt-0.5">
                      {formatNumber(infResult.effect_size.value, 4)}
                    </p>
                  </div>
                )}
                {infResult.confidence_interval && (
                  <div
                    className="p-3 bg-subtle border border-line"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    <p className="text-muted">CI 95%</p>
                    <p className="font-semibold text-fg mt-0.5">
                      [{formatNumber(infResult.confidence_interval[0], 3)},{" "}
                      {formatNumber(infResult.confidence_interval[1], 3)}]
                    </p>
                  </div>
                )}
              </div>

              {infResult.hypotheses && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div
                    className="border border-line p-3"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    <p className="text-muted font-medium">Hipotesis Nol (H0)</p>
                    <p className="text-fg mt-0.5">
                      {infResult.hypotheses.null}
                    </p>
                  </div>
                  <div
                    className="border border-line p-3"
                    style={{ borderRadius: "var(--radius-sm)" }}
                  >
                    <p className="text-muted font-medium">
                      Hipotesis Alternatif (H1)
                    </p>
                    <p className="text-fg mt-0.5">
                      {infResult.hypotheses.alternative}
                    </p>
                  </div>
                </div>
              )}

              {infResult.interpretation && (
                <p className="text-xs text-fg-2 leading-relaxed">
                  {infResult.interpretation}
                </p>
              )}

              {infResult.assumptions.length > 0 && (
                <div className="border-t border-line pt-3 space-y-2">
                  <p className="text-xs font-semibold text-fg">
                    Audit Asumsi Uji
                  </p>
                  <ul className="space-y-1.5 text-xs">
                    {infResult.assumptions.map((a, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <StatusBadge
                          kind={a.status === "WARNING" ? "warning" : "info"}
                          label={a.name}
                        />
                        <span className="text-fg-2">{a.detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </Card>
      )}
    </div>
  );
}
