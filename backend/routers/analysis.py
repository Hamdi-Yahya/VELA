"""Router wrappers for dataset visualizations, inferential statistics, and ML readiness."""

from __future__ import annotations

import json
import math
import tempfile
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from fastapi import APIRouter, HTTPException, Request
from scipy import stats as scipy_stats

from app.analyzer import (
    DataQualityDiagnoser,
    DatasetFingerprint,
    DatasetLoader,
    DuplicateAnalyzer,
    MissingValueAnalyzer,
    OutlierAnalyzer,
)
from app.analyzer.inferential_statistics import InferentialStatisticsAnalyzer
from app.analyzer.ml_readiness import analyze_ml_readiness
from app.analyzer.relationships import RelationshipAnalyzer
from app.core.exceptions import DatasetLoadError

router = APIRouter(prefix="/api/analysis", tags=["analysis"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_PLOT_ROWS = 20_000


def _strip_non_finite(obj: Any) -> Any:
    if isinstance(obj, float):
        return None if (math.isnan(obj) or math.isinf(obj)) else obj
    if isinstance(obj, dict):
        return {k: _strip_non_finite(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_strip_non_finite(v) for v in obj]
    return obj


def _json_safe(value: Any) -> Any:
    return _strip_non_finite(json.loads(json.dumps(value, default=str)))


async def _load_csv_from_request(request: Request, filename: str) -> pd.DataFrame:
    suffix = Path(filename.replace("\\", "/")).suffix.lower()
    if suffix != ".csv":
        raise HTTPException(status_code=400, detail="DORA versi web hanya membaca file CSV (.csv).")
    raw_bytes = await request.body()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="File dataset kosong.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Ukuran dataset terlalu besar. Maksimal 10 MB.")

    with tempfile.NamedTemporaryFile(prefix="dora-an-", suffix=".csv", delete=False) as tmp:
        tmp.write(raw_bytes)
        tmp_path = Path(tmp.name)
    try:
        return DatasetLoader().load(str(tmp_path))
    except DatasetLoadError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    finally:
        tmp_path.unlink(missing_ok=True)


def _sample_df(df: pd.DataFrame, max_rows: int = MAX_PLOT_ROWS) -> pd.DataFrame:
    if len(df) <= max_rows:
        return df
    step = math.ceil(len(df) / max_rows)
    return df.iloc[::step].head(max_rows)


def _matrix_payload(matrix: pd.DataFrame) -> dict[str, Any]:
    if matrix.empty:
        return {"columns": [], "values": []}
    limited = matrix.iloc[:24, :24]
    values = [
        [None if (v != v or not np.isfinite(float(v))) else round(float(v), 3) for v in row]
        for row in limited.to_numpy()
    ]
    return {"columns": [str(c) for c in limited.columns], "values": values}


@router.post("/visualize")
async def visualize_dataset(
    request: Request,
    filename: str = "dataset.csv",
    chart_type: str = "histogram",
    column: str = "",
    second_column: str = "",
) -> dict[str, Any]:
    """Compute visualization data matching Desktop AnalysisPage charts."""
    df = await _load_csv_from_request(request, filename)
    sample = _sample_df(df)

    if chart_type == "covariance":
        cov = RelationshipAnalyzer().covariance(sample)
        return _json_safe({"chart_type": chart_type, "matrix": _matrix_payload(cov)})

    if chart_type == "categorical_assoc":
        assoc = RelationshipAnalyzer().categorical_associations(sample)
        return _json_safe({"chart_type": chart_type, "matrix": _matrix_payload(assoc)})

    if not column or column not in sample.columns:
        numeric_cols = sample.select_dtypes(include=["number"]).columns.tolist()
        column = numeric_cols[0] if numeric_cols else str(sample.columns[0])

    series = sample[column]

    if chart_type == "bar":
        counts = series.astype("string").fillna("(kosong)").value_counts().head(12)
        return _json_safe({
            "chart_type": "bar",
            "column": column,
            "bins": [{"label": str(k)[:48], "count": int(v)} for k, v in counts.items()],
        })

    if chart_type in {"histogram", "box", "density", "ecdf", "qq"}:
        if not pd.api.types.is_numeric_dtype(series) or pd.api.types.is_bool_dtype(series):
            raise HTTPException(status_code=400, detail=f"Kolom '{column}' harus bertipe numerik untuk grafik ini.")
        vals = pd.to_numeric(series, errors="coerce").dropna().to_numpy(dtype=float)
        vals = vals[np.isfinite(vals)]
        if len(vals) == 0:
            raise HTTPException(status_code=400, detail=f"Kolom '{column}' tidak memiliki angka valid.")

        if chart_type == "histogram":
            low, high = float(np.min(vals)), float(np.max(vals))
            if low == high:
                bins = [{"label": f"{low:.3g}", "count": int(len(vals))}]
            else:
                counts, edges = np.histogram(vals, bins=min(15, max(5, int(np.sqrt(len(vals))))))
                bins = [
                    {"label": f"{edges[i]:.3g}–{edges[i+1]:.3g}", "count": int(counts[i])}
                    for i in range(len(counts))
                ]
            return _json_safe({
                "chart_type": "histogram",
                "column": column,
                "bins": bins,
                "summary": {
                    "mean": float(np.mean(vals)),
                    "median": float(np.median(vals)),
                    "std": float(np.std(vals, ddof=1)) if len(vals) > 1 else 0.0,
                    "count": int(len(vals)),
                },
            })

        if chart_type == "box":
            q1, med, q3 = [float(x) for x in np.percentile(vals, [25, 50, 75])]
            iqr = q3 - q1
            low_fence = q1 - 1.5 * iqr
            high_fence = q3 + 1.5 * iqr
            inliers = vals[(vals >= low_fence) & (vals <= high_fence)]
            outliers = vals[(vals < low_fence) | (vals > high_fence)]
            return _json_safe({
                "chart_type": "box",
                "column": column,
                "box": {
                    "label": column,
                    "min": float(np.min(inliers)) if len(inliers) else float(np.min(vals)),
                    "q1": q1,
                    "median": med,
                    "q3": q3,
                    "max": float(np.max(inliers)) if len(inliers) else float(np.max(vals)),
                    "outliers": [round(float(x), 4) for x in outliers[:40]],
                    "count": int(len(vals)),
                },
            })

        if chart_type == "density":
            if len(vals) < 3 or float(np.std(vals)) == 0.0:
                raise HTTPException(status_code=400, detail="Density plot membutuhkan minimal 3 nilai yang bervariasi.")
            kde = scipy_stats.gaussian_kde(vals)
            xs = np.linspace(float(np.min(vals)), float(np.max(vals)), 60)
            ys = kde(xs)
            return _json_safe({
                "chart_type": "density",
                "column": column,
                "points": [{"x": round(float(x), 4), "y": round(float(y), 6)} for x, y in zip(xs, ys)],
            })

        if chart_type == "ecdf":
            sorted_vals = np.sort(vals)
            step = max(1, len(sorted_vals) // 120)
            idx = np.unique(np.append(np.arange(0, len(sorted_vals), step), len(sorted_vals) - 1))
            points = [
                {"x": round(float(sorted_vals[i]), 4), "y": round(float((i + 1) / len(sorted_vals)), 4)}
                for i in idx
            ]
            return _json_safe({"chart_type": "ecdf", "column": column, "points": points})

        if chart_type == "qq":
            if len(vals) < 3:
                raise HTTPException(status_code=400, detail="Q-Q plot membutuhkan minimal 3 nilai numerik.")
            sample_vals = vals if len(vals) <= 600 else np.random.default_rng(42).choice(vals, 600, replace=False)
            (osm, osr), (slope, intercept, r) = scipy_stats.probplot(sample_vals, dist="norm")
            return _json_safe({
                "chart_type": "qq",
                "column": column,
                "points": [{"x": round(float(x), 4), "y": round(float(y), 4)} for x, y in zip(osm, osr)],
                "fit": {"slope": float(slope), "intercept": float(intercept), "r": float(r)},
            })

    if chart_type == "scatter":
        if not second_column or second_column not in sample.columns or second_column == column:
            raise HTTPException(status_code=400, detail="Pilih dua kolom numerik yang berbeda untuk Scatter Plot.")
        pair = sample[[column, second_column]].apply(pd.to_numeric, errors="coerce").dropna()
        pair = pair.loc[np.isfinite(pair.to_numpy(dtype=float)).all(axis=1)]
        if len(pair) < 2:
            raise HTTPException(status_code=400, detail="Tidak cukup pasangan nilai numerik untuk Scatter Plot.")
        if len(pair) > 500:
            pair = pair.sample(500, random_state=42)
        return _json_safe({
            "chart_type": "scatter",
            "x_column": column,
            "y_column": second_column,
            "points": [
                {"x": round(float(r[column]), 4), "y": round(float(r[second_column]), 4)}
                for _, r in pair.iterrows()
            ],
        })

    if chart_type == "grouped_box":
        if not second_column or second_column not in sample.columns or second_column == column:
            raise HTTPException(status_code=400, detail="Pilih kolom nilai numerik dan kolom kelompok kategori.")
        pair = pd.DataFrame({
            "val": pd.to_numeric(sample[column], errors="coerce"),
            "grp": sample[second_column].astype("string").fillna("(kosong)"),
        }).dropna()
        pair = pair.loc[np.isfinite(pair["val"].to_numpy(dtype=float))]
        if pair.empty:
            raise HTTPException(status_code=400, detail="Tidak ada pasangan nilai numerik & kelompok yang valid.")
        top_groups = pair["grp"].value_counts().head(10).index.tolist()
        boxes = []
        for g in top_groups:
            arr = pair.loc[pair["grp"] == g, "val"].to_numpy(dtype=float)
            if len(arr) == 0:
                continue
            q1, med, q3 = [float(x) for x in np.percentile(arr, [25, 50, 75])]
            iqr = q3 - q1
            lf, hf = q1 - 1.5 * iqr, q3 + 1.5 * iqr
            inliers = arr[(arr >= lf) & (arr <= hf)]
            outliers = arr[(arr < lf) | (arr > hf)]
            boxes.append({
                "label": str(g)[:24],
                "min": float(np.min(inliers)) if len(inliers) else float(np.min(arr)),
                "q1": q1,
                "median": med,
                "q3": q3,
                "max": float(np.max(inliers)) if len(inliers) else float(np.max(arr)),
                "outliers": [round(float(x), 4) for x in outliers[:20]],
                "count": int(len(arr)),
            })
        return _json_safe({
            "chart_type": "grouped_box",
            "column": column,
            "group_column": second_column,
            "boxes": boxes,
        })

    raise HTTPException(status_code=400, detail=f"Jenis grafik '{chart_type}' tidak dikenal.")


@router.post("/inferential")
async def run_inferential_test(
    request: Request,
    filename: str = "dataset.csv",
    test: str = "shapiro",
    column: str = "",
    second_column: str = "",
    group_column: str = "",
) -> dict[str, Any]:
    """Run an explicit inferential statistical test via InferentialStatisticsAnalyzer."""
    df = await _load_csv_from_request(request, filename)
    result = InferentialStatisticsAnalyzer().analyze(
        df,
        test=test,
        column=column or None,
        second_column=second_column or None,
        group_column=group_column or None,
    )
    return _json_safe(result)


@router.post("/ml-readiness")
async def run_ml_readiness(
    request: Request,
    filename: str = "dataset.csv",
    target: str = "",
    task: str = "",
) -> dict[str, Any]:
    """Compute pre-modeling ML Readiness assessment using app.analyzer.ml_readiness."""
    df = await _load_csv_from_request(request, filename)
    scoped = df.iloc[:, :120]
    missing = MissingValueAnalyzer().analyze(scoped)
    dups = DuplicateAnalyzer().analyze(df)
    outliers = OutlierAnalyzer().analyze(scoped)
    fp = DatasetFingerprint().generate(scoped)
    quality = DataQualityDiagnoser().diagnose(
        df,
        missing_values=missing,
        duplicates=dups,
        outliers=outliers,
        fingerprint=fp,
    )
    readiness = analyze_ml_readiness(
        scoped,
        missing_values=missing,
        duplicates=dups,
        outliers=outliers,
        quality_issues=quality,
        fingerprint=fp,
        target=target or None,
        task=task or None,
    )
    return _json_safe(readiness)

