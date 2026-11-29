"""Router wrapper for Vision Intelligence (image dataset readiness & analysis)."""

from __future__ import annotations

import base64
import json
import math
import shutil
import tempfile
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Request

from app.vision.analyzer import IMAGE_EXTENSIONS, analyze_image_dataset
from app.vision.readiness import assess_image_readiness
from app.vision.recommendations import recommend_approaches

router = APIRouter(prefix="/api/vision", tags=["vision"])

MAX_VISION_BYTES = 20 * 1024 * 1024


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


@router.post("/analyze")
async def analyze_vision(
    request: Request,
    filename: str = "",
    task: str = "classification",
) -> dict[str, Any]:
    """Analyze uploaded image files (JSON base64 list) or a raw ZIP archive."""
    temp_dir = Path(tempfile.mkdtemp(prefix="dora-vision-"))
    try:
        content_type = (request.headers.get("content-type") or "").lower()
        target_path: Path = temp_dir
        selected_task = task

        if "application/json" in content_type:
            try:
                payload = await request.json()
            except Exception as exc:
                raise HTTPException(status_code=400, detail="Payload JSON tidak valid.") from exc

            selected_task = str(payload.get("task") or task or "classification")
            raw_files = payload.get("files") if isinstance(payload, dict) else None
            if not isinstance(raw_files, list) or not raw_files:
                raise HTTPException(status_code=400, detail="Unggah minimal satu gambar.")

            total_bytes = 0
            saved_count = 0
            for idx, item in enumerate(raw_files):
                if not isinstance(item, dict):
                    continue
                raw_name = str(item.get("path") or item.get("name") or f"image_{idx}.png").replace("\\", "/")
                safe_parts = [p for p in Path(raw_name).parts if p not in {"", ".", "..", "/"}]
                rel_path = Path(*safe_parts) if safe_parts else Path(f"image_{idx}.png")
                if rel_path.suffix.lower() not in IMAGE_EXTENSIONS:
                    continue

                b64 = str(item.get("data_base64") or "")
                if "," in b64 and b64.startswith("data:"):
                    b64 = b64.split(",", 1)[1]
                try:
                    raw_bytes = base64.b64decode(b64)
                except Exception:
                    continue

                total_bytes += len(raw_bytes)
                if total_bytes > MAX_VISION_BYTES:
                    raise HTTPException(status_code=413, detail="Total ukuran gambar maksimal 20 MB.")

                dest = temp_dir / rel_path
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(raw_bytes)
                saved_count += 1

            if saved_count == 0:
                raise HTTPException(
                    status_code=400,
                    detail="Tidak ada gambar yang didukung (JPG, PNG, WEBP, BMP, TIFF).",
                )
        else:
            raw_bytes = await request.body()
            if not raw_bytes:
                raise HTTPException(status_code=400, detail="File dataset visual kosong.")
            if len(raw_bytes) > MAX_VISION_BYTES:
                raise HTTPException(status_code=413, detail="Ukuran file maksimal 20 MB.")

            clean_name = Path((filename or "dataset.zip").replace("\\", "/")).name
            suffix = Path(clean_name).suffix.lower()
            if suffix == ".zip":
                zip_path = temp_dir / "dataset.zip"
                zip_path.write_bytes(raw_bytes)
                target_path = zip_path
            elif suffix in IMAGE_EXTENSIONS:
                (temp_dir / clean_name).write_bytes(raw_bytes)
            else:
                raise HTTPException(
                    status_code=400,
                    detail="Format tidak didukung. Kirim arsip ZIP atau file gambar (JPG, PNG, WEBP, BMP, TIFF).",
                )

        analysis = analyze_image_dataset(target_path)
        readiness = assess_image_readiness(analysis, selected_task)
        recommendations = recommend_approaches("image", analysis, selected_task)

        sanitized = dict(analysis)
        sanitized.pop("source_path", None)
        sanitized["sample_references"] = [
            {
                "name": ref.get("name"),
                "label": ref.get("label"),
                "kind": ref.get("kind"),
            }
            for ref in (analysis.get("sample_references") or [])
        ]

        return _json_safe(
            {
                "analysis": sanitized,
                "readiness": readiness,
                "recommendations": recommendations,
            }
        )
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Gagal menganalisis dataset visual: {exc}") from exc
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)
