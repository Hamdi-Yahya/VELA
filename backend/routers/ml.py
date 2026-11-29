"""Router wrapper for empirical ML evaluation."""

from __future__ import annotations

import json
import math
import tempfile
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Request

from app.analyzer import DatasetFingerprint, DatasetLoader
from app.ml.intelligence import MLIntelligenceEngine
from backend.routers.jobs import submit_job, update_job

router = APIRouter(prefix="/api/ml", tags=["ml"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024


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


@router.post("/evaluate")
async def evaluate_ml_models(
    request: Request,
    filename: str = "dataset.csv",
    target: str = "",
    task: str = "",
    methods: str = "",
    selected_features: str = "",
    time_column: str = "",
    test_size: float = 0.2,
    cv_folds: int = 5,
) -> dict[str, str]:
    """Start background ML training and evaluation on an uploaded CSV."""
    suffix = Path(filename.replace("\\", "/")).suffix.lower()
    if suffix != ".csv":
        raise HTTPException(status_code=400, detail="Evaluasi ML web hanya membaca file CSV (.csv).")

    raw_bytes = await request.body()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="File dataset kosong.")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Ukuran dataset terlalu besar. Maksimal 10 MB.")
    if not 0.0 < test_size < 0.5:
        raise HTTPException(status_code=400, detail="Porsi data uji harus antara 5% hingga 45%.")

    requested_methods = [m.strip() for m in methods.split(",") if m.strip()][:5] or None
    parsed_features: list[str] | None = None
    if selected_features.strip():
        raw_sf = selected_features.strip()
        if raw_sf.startswith("["):
            try:
                loaded = json.loads(raw_sf)
                if isinstance(loaded, list):
                    parsed_features = [str(c) for c in loaded if str(c).strip()] or None
            except Exception:
                parsed_features = None
        if parsed_features is None:
            parsed_features = [c.strip() for c in raw_sf.split(",") if c.strip()] or None
    task_override = task.strip() or None
    target_override = target.strip() or None
    time_col_override = time_column.strip() or None

    with tempfile.NamedTemporaryFile(prefix="dora-ml-", suffix=".csv", delete=False) as tmp:
        tmp.write(raw_bytes)
        tmp_path = Path(tmp.name)

    def _worker(job_id: str, cancel_event) -> dict[str, Any]:
        try:
            update_job(job_id, phase="Membaca dataset CSV", done=15, total=100, message="Memuat dataset ke memori…")
            if cancel_event.is_set():
                return {}
            df = DatasetLoader().load(str(tmp_path))

            update_job(job_id, phase="Membuat fingerprint dataset", done=35, total=100, message="Mengenali fitur dan kandidat target…")
            if cancel_event.is_set():
                return {}
            fingerprint = DatasetFingerprint().generate(df.iloc[:, :120])

            update_job(job_id, phase="Melatih & memvalidasi model", done=55, total=100, message="Menjalankan validasi silang model ML…")
            if cancel_event.is_set():
                return {}
            result = MLIntelligenceEngine().analyze(
                dataframe=df,
                fingerprint=fingerprint,
                evaluate_models=True,
                task_override=task_override,
                target_override=target_override,
                time_column=time_col_override,
                requested_methods=requested_methods,
                selected_features=parsed_features,
                test_size=test_size,
                cv_folds=max(2, min(10, int(cv_folds))),
            )
            update_job(job_id, phase="Menyusun peringkat empiris", done=95, total=100, message="Menyiapkan tabel perbandingan metrik…")
            return _json_safe(result)
        finally:
            tmp_path.unlink(missing_ok=True)

    job_id = submit_job("Menyiapkan evaluasi ML", _worker)
    return {"job_id": job_id}

