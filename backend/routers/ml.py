"""Router wrapper for empirical ML evaluation."""

from __future__ import annotations

import json
import tempfile
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Request

from app.analyzer import DatasetFingerprint, DatasetLoader
from app.ml.intelligence import MLIntelligenceEngine
from backend.routers.jobs import submit_job, update_job

router = APIRouter(prefix="/api/ml", tags=["ml"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024


def _json_safe(value: Any) -> Any:
    return json.loads(json.dumps(value, default=str))


@router.post("/evaluate")
async def evaluate_ml_models(
    request: Request,
    filename: str = "dataset.csv",
    target: str = "",
    task: str = "",
    methods: str = "",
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
    task_override = task.strip() or None
    target_override = target.strip() or None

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
                requested_methods=requested_methods,
                test_size=test_size,
                cv_folds=max(2, min(10, int(cv_folds))),
            )
            update_job(job_id, phase="Menyusun peringkat empiris", done=95, total=100, message="Menyiapkan tabel perbandingan metrik…")
            return _json_safe(result)
        finally:
            tmp_path.unlink(missing_ok=True)

    job_id = submit_job("Menyiapkan evaluasi ML", _worker)
    return {"job_id": job_id}

