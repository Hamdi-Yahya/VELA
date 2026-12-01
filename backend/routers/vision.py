"""Router wrapper for Vision Intelligence (image dataset readiness, analysis, and classification)."""

from __future__ import annotations

import base64
import importlib.util
import json
import math
import os
import shutil
import tempfile
from collections import Counter
from pathlib import Path
from typing import Any

import numpy as np
from fastapi import APIRouter, HTTPException, Request
from PIL import Image, ImageOps

from app.vision.analyzer import IMAGE_EXTENSIONS, analyze_image_dataset
from app.vision.image_classifier import (
    MODEL_BYTES,
    MODEL_NAME,
    MODEL_VERSION,
    ensure_model_bundle,
    model_bundle_available,
    model_bundle_paths,
    recognize_image_dataset,
)
from app.vision.readiness import assess_image_readiness
from app.vision.recommendations import recommend_approaches
from backend.upload_utils import MAX_VISION_UPLOAD_BYTES

router = APIRouter(prefix="/api/vision", tags=["vision"])

MAX_VISION_BYTES = MAX_VISION_UPLOAD_BYTES
MAX_LEGACY_JSON_BYTES = 20 * 1024 * 1024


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


def _vision_cache_dir() -> Path:
    custom = os.getenv("VELA_DATA_DIR", "").strip()
    if custom:
        root = Path(custom).expanduser().resolve() / "vision_models"
    else:
        from app.core.config import get_data_dir

        root = get_data_dir() / "vision_models"
    root.mkdir(parents=True, exist_ok=True)
    return root


async def _materialize_vision_payload(
    request: Request,
    temp_dir: Path,
    filename: str = "",
    default_task: str = "classification",
) -> tuple[Path, str, dict[str, Any]]:
    """Save multipart image collections or raw ZIP/image bodies to disk."""
    content_type = (request.headers.get("content-type") or "").lower()
    target_path: Path = temp_dir
    selected_task = default_task
    options: dict[str, Any] = {}

    if "multipart/form-data" in content_type:
        try:
            form = await request.form(max_files=10_000, max_fields=10)
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Form unggahan gambar tidak valid.") from exc
        try:
            selected_task = str(form.get("task") or default_task or "classification")
            options = {
                "auto_download": str(form.get("auto_download") or "false").lower() == "true",
                "train_custom": str(form.get("train_custom") or "true").lower() == "true",
            }
            raw_paths = form.get("paths")
            try:
                paths = json.loads(str(raw_paths)) if raw_paths else []
            except (TypeError, json.JSONDecodeError):
                paths = []
            if not isinstance(paths, list):
                paths = []
            upload_files = form.getlist("files")
            declared_total = sum(
                int(getattr(upload, "size", 0) or 0)
                for upload in upload_files
                if hasattr(upload, "read")
            )
            if declared_total > MAX_VISION_BYTES:
                raise HTTPException(
                    status_code=413,
                    detail="Total ukuran dataset gambar maksimal 500 MB.",
                )
            total_bytes = 0
            saved_count = 0
            for idx, upload in enumerate(upload_files):
                if not hasattr(upload, "read"):
                    continue
                raw_name = (
                    str(paths[idx]) if idx < len(paths) and paths[idx]
                    else str(getattr(upload, "filename", "") or f"image_{idx}.png")
                ).replace("\\", "/")
                parts = [part for part in Path(raw_name).parts if part not in {"", ".", "..", "/"}]
                if parts and parts[0].endswith(":"):
                    parts = parts[1:]
                rel_path = Path(*parts) if parts else Path(f"image_{idx}.png")
                if rel_path.suffix.lower() not in IMAGE_EXTENSIONS:
                    continue

                dest = temp_dir / rel_path
                dest.parent.mkdir(parents=True, exist_ok=True)
                with dest.open("wb") as target:
                    while chunk := await upload.read(1024 * 1024):
                        total_bytes += len(chunk)
                        if total_bytes > MAX_VISION_BYTES:
                            raise HTTPException(
                                status_code=413,
                                detail="Total ukuran dataset gambar maksimal 500 MB.",
                            )
                        target.write(chunk)
                saved_count += 1

            if saved_count == 0:
                raise HTTPException(
                    status_code=400,
                    detail="Tidak ada gambar yang didukung (JPG, PNG, WEBP, BMP, TIFF).",
                )
        finally:
            await form.close()
    elif "application/json" in content_type:
        try:
            content_length = int(request.headers.get("content-length", "0"))
        except ValueError:
            content_length = 0
        if content_length > MAX_LEGACY_JSON_BYTES:
            raise HTTPException(
                status_code=413,
                detail="Unggahan gambar besar harus memakai transfer file langsung.",
            )
        try:
            raw_payload = await request.body()
            if len(raw_payload) > MAX_LEGACY_JSON_BYTES:
                raise HTTPException(
                    status_code=413,
                    detail="Unggahan gambar besar harus memakai transfer file langsung.",
                )
            payload = json.loads(raw_payload)
        except Exception as exc:
            if isinstance(exc, HTTPException):
                raise
            raise HTTPException(status_code=400, detail="Payload JSON tidak valid.") from exc

        if not isinstance(payload, dict):
            raise HTTPException(status_code=400, detail="Payload harus berupa objek JSON.")

        selected_task = str(payload.get("task") or default_task or "classification")
        options = {
            "auto_download": bool(payload.get("auto_download", False)),
            "train_custom": bool(payload.get("train_custom", True)),
        }
        raw_files = payload.get("files")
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
                raise HTTPException(status_code=413, detail="Total ukuran dataset gambar maksimal 500 MB.")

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
        clean_name = Path((filename or "dataset.zip").replace("\\", "/")).name
        suffix = Path(clean_name).suffix.lower()
        if suffix == ".zip":
            zip_path = temp_dir / "dataset.zip"
            target_path = zip_path
        elif suffix in IMAGE_EXTENSIONS:
            zip_path = temp_dir / clean_name
        else:
            raise HTTPException(
                status_code=400,
                detail="Format tidak didukung. Kirim arsip ZIP atau file gambar (JPG, PNG, WEBP, BMP, TIFF).",
            )

        output_path = zip_path if suffix == ".zip" else temp_dir / clean_name
        total_bytes = 0
        with output_path.open("wb") as target:
            async for chunk in request.stream():
                total_bytes += len(chunk)
                if total_bytes > MAX_VISION_BYTES:
                    raise HTTPException(
                        status_code=413,
                        detail="Ukuran dataset visual maksimal 500 MB.",
                    )
                target.write(chunk)
        if total_bytes == 0:
            raise HTTPException(status_code=400, detail="File dataset visual kosong.")

    return target_path, selected_task, options


def _extract_color_features(img: Image.Image) -> np.ndarray:
    rgb = ImageOps.exif_transpose(img).convert("RGB").resize((64, 64), Image.Resampling.BILINEAR)
    arr = np.asarray(rgb, dtype=np.float32) / 255.0
    feats: list[np.ndarray] = []
    for ch in range(3):
        hist, _ = np.histogram(arr[:, :, ch], bins=16, range=(0.0, 1.0), density=True)
        feats.append(hist.astype(np.float32))
    means = arr.mean(axis=(0, 1))
    stds = arr.std(axis=(0, 1))
    feats.extend([means.astype(np.float32), stds.astype(np.float32)])
    return np.concatenate(feats)


def _run_lightweight_baseline_classifier(
    target_path: Path,
    analysis: dict[str, Any],
) -> dict[str, Any]:
    """CPU-only RGB histogram baseline classifier when OpenCV DNN or ONNX MobileNetV2 bundle is not present."""
    from sklearn.linear_model import LogisticRegression
    from sklearn.metrics import accuracy_score, balanced_accuracy_score, confusion_matrix, f1_score
    from sklearn.model_selection import train_test_split
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import StandardScaler

    import zipfile

    samples: list[tuple[str, str | None, np.ndarray]] = []
    unreadable = 0

    if target_path.is_file() and target_path.suffix.lower() == ".zip":
        with zipfile.ZipFile(target_path, "r") as zf:
            for info in zf.infolist():
                if info.is_dir():
                    continue
                p = Path(info.filename)
                if p.suffix.lower() not in IMAGE_EXTENSIONS:
                    continue
                parts = [part for part in p.parts[:-1] if part not in {"", ".", "__MACOSX"}]
                label = parts[-1] if parts else None
                try:
                    with zf.open(info, "r") as stream, Image.open(stream) as img:
                        samples.append((info.filename, label, _extract_color_features(img)))
                except Exception:
                    unreadable += 1
    else:
        for file_path in sorted(target_path.rglob("*")):
            if not file_path.is_file() or file_path.suffix.lower() not in IMAGE_EXTENSIONS:
                continue
            rel = file_path.relative_to(target_path)
            parts = [part for part in rel.parts[:-1] if part not in {"", "."}]
            label = parts[-1] if parts else None
            try:
                with Image.open(file_path) as img:
                    samples.append((rel.as_posix(), label, _extract_color_features(img)))
            except Exception:
                unreadable += 1

    if not samples:
        raise ValueError("Tidak ada gambar valid untuk klasifikasi.")

    labeled = [(name, lbl, vec) for name, lbl, vec in samples if lbl]
    label_counts = Counter(lbl for _, lbl, _ in labeled)
    valid_classes = sorted([c for c, n in label_counts.items() if n >= 3])

    custom_ml: dict[str, Any]
    sample_predictions: list[dict[str, Any]] = []
    predicted_dist: Counter[str] = Counter()

    if len(valid_classes) >= 2:
        filtered = [(n, lbl, vec) for n, lbl, vec in labeled if lbl in valid_classes]
        X = np.vstack([vec for _, _, vec in filtered])
        y = np.asarray([lbl for _, lbl, _ in filtered])
        test_size = 0.25 if len(filtered) >= 8 else max(len(valid_classes), 2) / len(filtered)
        test_size = min(0.5, max(0.2, test_size))
        try:
            X_train, X_test, y_train, y_test = train_test_split(
                X, y, test_size=test_size, random_state=42, stratify=y
            )
        except ValueError:
            X_train, X_test, y_train, y_test = train_test_split(
                X, y, test_size=test_size, random_state=42
            )

        pipe = Pipeline([
            ("scaler", StandardScaler()),
            ("clf", LogisticRegression(max_iter=500, random_state=42)),
        ])
        pipe.fit(X_train, y_train)
        y_pred = pipe.predict(X_test)
        classes = [str(c) for c in pipe.classes_]

        probs_all = pipe.predict_proba(np.vstack([vec for _, _, vec in samples]))
        for idx, (name, folder_lbl, _) in enumerate(samples):
            probs = probs_all[idx]
            order = np.argsort(probs)[::-1][:5]
            preds = [{"label": classes[int(i)], "score": float(probs[int(i)])} for i in order]
            predicted_dist[preds[0]["label"]] += 1
            if idx < 24:
                sample_predictions.append(
                    {
                        "name": name,
                        "folder_csv_label": folder_lbl,
                        "predictions": preds,
                    }
                )

        custom_ml = {
            "status": "evaluated",
            "method": "RGB Histogram + LogisticRegression Baseline (CPU)",
            "selected_model": "LogisticRegression (RGB Histogram)",
            "split": f"{int((1 - test_size) * 100)}/{int(test_size * 100)} holdout",
            "feature_count": int(X.shape[1]),
            "training_samples": int(len(X_train)),
            "validation_samples": int(len(X_test)),
            "class_count": len(classes),
            "classes": classes,
            "confusion_matrix": confusion_matrix(y_test, y_pred, labels=classes).tolist(),
            "accuracy": float(accuracy_score(y_test, y_pred)),
            "balanced_accuracy": float(balanced_accuracy_score(y_test, y_pred)),
            "macro_f1": float(f1_score(y_test, y_pred, average="macro", zero_division=0)),
            "weighted_f1": float(f1_score(y_test, y_pred, average="weighted", zero_division=0)),
            "note": (
                "Baseline warna RGB digunakan karena bundel MobileNetV2 ONNX belum diunduh "
                "atau OpenCV DNN belum tersedia di server. Aktifkan unduh MobileNetV2 ONNX untuk "
                "fitur deep visual pretrained ImageNet-1K."
            ),
        }
    else:
        for name, folder_lbl, _ in samples[:24]:
            tag = folder_lbl or "tanpa_label"
            predicted_dist[tag] += 1
            sample_predictions.append(
                {
                    "name": name,
                    "folder_csv_label": folder_lbl,
                    "predictions": [{"label": tag, "score": 1.0}],
                }
            )
        custom_ml = {
            "status": "not_trained",
            "note": (
                "Klasifikasi kustom memerlukan minimal 2 kelas folder berbeda dengan ≥ 3 gambar per kelas "
                "(atau unduh bundel MobileNetV2 ONNX untuk pengenalan 1.000 kelas ImageNet)."
            ),
        }

    top1_scores = [p["predictions"][0]["score"] for p in sample_predictions if p["predictions"]]
    return {
        "model": "VELA Lightweight Visual Classifier (RGB Baseline)",
        "model_version": "rgb-hist-v1",
        "model_task": "supervised image classification baseline",
        "backend_mode": "lightweight_rgb_fallback",
        "total_files": len(samples) + unreadable,
        "classified_count": len(samples),
        "unreadable_count": unreadable,
        "mean_top1_score": float(np.mean(top1_scores)) if top1_scores else 0.0,
        "predicted_class_distribution": dict(predicted_dist.most_common()),
        "sample_predictions": sample_predictions,
        "custom_ml": custom_ml,
        "label_source": analysis.get("label_source"),
        "method_note": (
            "Mode baseline RGB lokal berjalan di CPU tanpa unduhan model eksternal. "
            "Untuk inferensi ImageNet-1K MobileNetV2 ONNX seperti Desktop, aktifkan opsi unduh model ONNX."
        ),
    }


@router.get("/classifier-status")
def vision_classifier_status() -> dict[str, Any]:
    """Check whether OpenCV DNN and MobileNetV2 ONNX model bundle are available locally."""
    cache_dir = _vision_cache_dir()
    cv2_available = importlib.util.find_spec("cv2") is not None
    bundle_ready = model_bundle_available(cache_dir)
    model_path, labels_path = model_bundle_paths(cache_dir)
    return _json_safe(
        {
            "model_name": MODEL_NAME,
            "model_version": MODEL_VERSION,
            "model_size_bytes": MODEL_BYTES,
            "opencv_available": cv2_available,
            "bundle_ready": bundle_ready,
            "model_path": str(model_path),
            "labels_path": str(labels_path),
        }
    )


@router.post("/analyze")
async def analyze_vision(
    request: Request,
    filename: str = "",
    task: str = "classification",
) -> dict[str, Any]:
    """Analyze uploaded image files (JSON base64 list) or a raw ZIP archive."""
    temp_dir = Path(tempfile.mkdtemp(prefix="dora-vision-"))
    try:
        target_path, selected_task, _opts = await _materialize_vision_payload(
            request, temp_dir, filename=filename, default_task=task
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


@router.post("/classify")
async def classify_vision_dataset(
    request: Request,
    filename: str = "",
    auto_download: bool = False,
) -> dict[str, Any]:
    """Run image recognition (MobileNetV2 ONNX via app.vision.image_classifier) + custom ML training."""
    temp_dir = Path(tempfile.mkdtemp(prefix="vela-vision-cls-"))
    try:
        target_path, _task, opts = await _materialize_vision_payload(
            request, temp_dir, filename=filename, default_task="classification"
        )
        should_download = auto_download or bool(opts.get("auto_download", False))

        analysis = analyze_image_dataset(target_path)
        cache_dir = _vision_cache_dir()
        cv2_available = importlib.util.find_spec("cv2") is not None
        bundle_ready = model_bundle_available(cache_dir)

        if cv2_available and (bundle_ready or should_download):
            try:
                model_path, labels_path = ensure_model_bundle(cache_dir)
                result = recognize_image_dataset(
                    target_path,
                    model_path=model_path,
                    labels_path=labels_path,
                    model_directory=cache_dir,
                    sample_references=analysis.get("sample_references") or [],
                    known_label_counts=analysis.get("label_distribution") or {},
                    label_source=analysis.get("label_source"),
                )
                result["backend_mode"] = "mobilenetv2_onnx"
                result.pop("dataset_path", None)
                return _json_safe(result)
            except Exception:
                # Fall through gracefully to CPU RGB baseline if download/network fails
                pass

        baseline = _run_lightweight_baseline_classifier(target_path, analysis)
        return _json_safe(baseline)
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Gagal menjalankan klasifikasi visual: {exc}") from exc
    finally:
        shutil.rmtree(temp_dir, ignore_errors=True)
