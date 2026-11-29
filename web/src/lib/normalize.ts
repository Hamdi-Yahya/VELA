import type {
  CleanReport,
  ColumnDistribution,
  ColumnStat,
  DatasetAnalysis,
  MissingStat,
  OutlierStat,
  QualityItem,
} from "./types";

/** Ubah nilai tak menentu (NaN, Infinity, null, string) menjadi angka aman */
export function safeNum(value: unknown, fallback = 0): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

/** Ubah angka opsional ke number | null agar NaN/Infinity tidak pernah bocor ke UI */
export function safeOptNum(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

export function safeArr<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/** Normalisasi response /api/datasets/analyze agar aman dari null, undefined, NaN, atau field parsial */
export function normalizeDatasetAnalysis(raw: unknown): DatasetAnalysis {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Partial<DatasetAnalysis>;
  const rawProfile = (obj.profile ?? {}) as Partial<DatasetAnalysis["profile"]>;
  const columnNames = safeArr<string>(obj.column_names).map((c) => String(c));
  const preview = safeArr<Record<string, string | number | boolean | null>>(obj.preview).filter(
    (r) => r && typeof r === "object"
  );

  const statistics: ColumnStat[] = safeArr<Partial<ColumnStat>>(obj.statistics).map((s) => ({
    column: String(s?.column ?? ""),
    dtype: String(s?.dtype ?? "unknown"),
    missing_count: safeNum(s?.missing_count),
    missing_percentage: safeNum(s?.missing_percentage),
    unique_count: safeNum(s?.unique_count),
    unique_percentage: safeNum(s?.unique_percentage),
    mean: safeOptNum(s?.mean),
    median: safeOptNum(s?.median),
    std: safeOptNum(s?.std),
    min: safeOptNum(s?.min),
    max: safeOptNum(s?.max),
    q1: safeOptNum(s?.q1),
    q3: safeOptNum(s?.q3),
    skewness: safeOptNum(s?.skewness),
    category_count: s?.category_count !== undefined ? safeNum(s.category_count) : undefined,
    top_values: safeArr<{ value: string; frequency: number }>(s?.top_values).map((tv) => ({
      value: String(tv?.value ?? ""),
      frequency: safeNum(tv?.frequency),
    })),
  }));

  const missing_values: MissingStat[] = safeArr<Partial<MissingStat>>(obj.missing_values).map((m) => ({
    column: String(m?.column ?? ""),
    missing_count: safeNum(m?.missing_count),
    missing_percentage: safeNum(m?.missing_percentage),
    zero_count: safeNum(m?.zero_count),
    zero_percentage: safeNum(m?.zero_percentage),
  }));

  const outliers: OutlierStat[] = safeArr<Partial<OutlierStat>>(obj.outliers).map((o) => ({
    column: String(o?.column ?? ""),
    outlier_count: safeNum(o?.outlier_count),
    outlier_percentage: safeNum(o?.outlier_percentage),
    lower_bound: safeNum(o?.lower_bound),
    upper_bound: safeNum(o?.upper_bound),
  }));

  const distributions: ColumnDistribution[] = safeArr<Partial<ColumnDistribution>>(
    obj.distributions
  )
    .filter((d) => d && typeof d.column === "string")
    .map((d) => ({
      column: String(d.column),
      kind: d.kind === "numeric" ? "numeric" : "categorical",
      bins: safeArr<{ label: string; count: number }>(d.bins).map((b) => ({
        label: String(b?.label ?? ""),
        count: safeNum(b?.count),
      })),
      missing: safeNum(d.missing),
    }));

  const rawCorr = (obj.correlations ?? {}) as Partial<DatasetAnalysis["correlations"]>;
  const corrCols = safeArr<string>(rawCorr.columns).map((c) => String(c));
  const corrValues = safeArr<unknown[]>(rawCorr.values).map((row) =>
    safeArr<unknown>(row).map((v) => safeOptNum(v))
  );

  const rawQuality = safeArr<Partial<QualityItem>>(obj.quality);
  const quality: QualityItem[] = rawQuality.map((q) => {
    const sev =
      q?.severity === "critical" || q?.severity === "warning" || q?.severity === "info"
        ? q.severity
        : "info";
    return {
      category: String(q?.category ?? "umum"),
      title: String(q?.title ?? "Temuan kualitas data"),
      severity: sev,
      problem: String(q?.problem ?? ""),
      magnitude: String(q?.magnitude ?? ""),
      impact: String(q?.impact ?? ""),
      options: safeArr<string>(q?.options).map((o) => String(o)),
      affected_columns: safeArr<string>(q?.affected_columns).map((c) => String(c)),
      metrics:
        q?.metrics && typeof q.metrics === "object"
          ? (q.metrics as Record<string, unknown>)
          : {},
    };
  });

  const rawMl = (obj.ml_intelligence ?? {}) as Partial<DatasetAnalysis["ml_intelligence"]>;
  const rawTd = (rawMl.task_detection ?? {}) as Partial<
    DatasetAnalysis["ml_intelligence"]["task_detection"]
  >;
  const rawRec = (rawMl.recommendation ?? {}) as Partial<
    DatasetAnalysis["ml_intelligence"]["recommendation"]
  >;

  const rawFp = (obj.fingerprint ?? {}) as Partial<DatasetAnalysis["fingerprint"]>;
  const rawFpRep = (rawFp.representation ?? {}) as Partial<
    DatasetAnalysis["fingerprint"]["representation"]
  >;

  const rawDups = (obj.duplicates ?? {}) as Partial<DatasetAnalysis["duplicates"]>;
  const rawDupsDetail = (obj.duplicates_detail ?? {}) as Partial<
    DatasetAnalysis["duplicates_detail"]
  >;
  const rawLimits = (obj.limits ?? {}) as Partial<DatasetAnalysis["limits"]>;

  const rows = safeNum(rawProfile.rows);
  const columns = safeNum(rawProfile.columns, columnNames.length);

  return {
    filename: String(obj.filename || "dataset.csv"),
    profile: {
      rows,
      columns,
      memory_usage: safeNum(rawProfile.memory_usage),
      duplicate_rows: safeNum(rawProfile.duplicate_rows, safeNum(rawDups.duplicate_count)),
      missing_values: safeNum(rawProfile.missing_values),
      numeric_columns: safeNum(rawProfile.numeric_columns),
      categorical_columns: safeNum(rawProfile.categorical_columns),
      datetime_columns: safeNum(rawProfile.datetime_columns),
    },
    column_names: columnNames,
    preview,
    statistics,
    missing_values,
    outliers,
    duplicates: {
      duplicate_count: safeNum(rawDups.duplicate_count, safeNum(rawProfile.duplicate_rows)),
      duplicate_percentage: safeNum(rawDups.duplicate_percentage),
    },
    duplicates_detail: {
      count: safeNum(rawDupsDetail.count, safeNum(rawDups.duplicate_count)),
      rows: safeArr<Record<string, string | number | boolean | null>>(rawDupsDetail.rows).filter(
        (r) => r && typeof r === "object"
      ),
    },
    distributions,
    correlations: {
      columns: corrCols,
      values: corrValues,
    },
    fingerprint: {
      hash: String(rawFp.hash ?? ""),
      representation: {
        characteristics:
          rawFpRep.characteristics && typeof rawFpRep.characteristics === "object"
            ? rawFpRep.characteristics
            : {},
        target_candidates: safeArr<string>(rawFpRep.target_candidates).map((t) => String(t)),
        keywords: safeArr<string>(rawFpRep.keywords).map((k) => String(k)),
        categories:
          rawFpRep.categories && typeof rawFpRep.categories === "object"
            ? rawFpRep.categories
            : {},
        column_signature: safeArr(rawFpRep.column_signature),
      },
    },
    quality,
    ml_intelligence: {
      status: String(rawMl.status ?? "ESTIMATED"),
      task_detection: {
        primary_task: rawTd.primary_task
          ? {
              task: String(rawTd.primary_task.task ?? ""),
              label: rawTd.primary_task.label ? String(rawTd.primary_task.label) : undefined,
              score: safeOptNum(rawTd.primary_task.score) ?? undefined,
              target: rawTd.primary_task.target ?? null,
              reasons: safeArr<string>(rawTd.primary_task.reasons).map((r) => String(r)),
            }
          : null,
        tasks: safeArr(rawTd.tasks),
        message: rawTd.message ? String(rawTd.message) : undefined,
      },
      recommendation: {
        recommendations: safeArr(rawRec.recommendations),
        recommendation_count: safeNum(
          rawRec.recommendation_count,
          safeArr(rawRec.recommendations).length
        ),
        message: String(rawRec.message ?? ""),
      },
      evaluation_status: String(rawMl.evaluation_status ?? "SKIPPED"),
    },
    limits: {
      columns_total: safeNum(rawLimits.columns_total, columns),
      columns_analyzed: safeNum(rawLimits.columns_analyzed, statistics.length || columns),
      rows_total: safeNum(rawLimits.rows_total, rows),
      truncated: Boolean(rawLimits.truncated),
    },
  };
}

/** Normalisasi CleanReport dari header X-Dora-Report agar tidak pernah crash jika parsial/kosong */
export function normalizeCleanReport(raw: unknown, fallbackStrategy = "impute"): CleanReport {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<CleanReport>;
  return {
    strategy: String(r.strategy || fallbackStrategy),
    rows_before: safeNum(r.rows_before),
    rows_after: safeNum(r.rows_after),
    rows_dropped: safeNum(r.rows_dropped),
    percent_dropped: safeNum(r.percent_dropped),
    columns_after: safeNum(r.columns_after),
    missing_before: safeNum(r.missing_before),
    missing_after: safeNum(r.missing_after),
    duplicates_before:
      r.duplicates_before !== undefined ? safeNum(r.duplicates_before) : undefined,
    duplicates_after:
      r.duplicates_after !== undefined ? safeNum(r.duplicates_after) : undefined,
    imputed_columns: safeArr<string>(r.imputed_columns).map((c) => String(c)),
    cells_imputed: safeNum(r.cells_imputed),
    dropped_empty_columns: safeArr<string>(r.dropped_empty_columns).map((c) => String(c)),
    warnings: safeArr<string>(r.warnings).map((w) => String(w)),
  };
}
