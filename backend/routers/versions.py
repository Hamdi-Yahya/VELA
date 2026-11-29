"""Router wrapper for server-side ProjectRepository & DatasetVersionManager (with legacy path fix)."""

from __future__ import annotations

import io
import json
import os
from dataclasses import asdict
from pathlib import Path
from typing import Any

import pandas as pd
from fastapi import APIRouter, HTTPException, Request
from starlette.responses import Response

from app.storage.database import Database
from app.storage.project_repository import ProjectRepository
from app.storage.version_manager import DatasetVersionManager

router = APIRouter(prefix="/api/projects", tags=["projects"])

MAX_CSV_BYTES = 10 * 1024 * 1024


def _json_safe(value: Any) -> Any:
    return json.loads(json.dumps(value, default=str))


def _storage_dir() -> Path:
    custom = os.getenv("VELA_DATA_DIR", "").strip()
    if custom:
        root = Path(custom).expanduser().resolve()
    else:
        from app.core.config import get_data_dir

        root = get_data_dir()
    root.mkdir(parents=True, exist_ok=True)
    return root


def _get_services() -> tuple[ProjectRepository, DatasetVersionManager]:
    root = _storage_dir()
    db = Database(db_path=root / "dataset_research.db")
    repo = ProjectRepository(db)
    vm = DatasetVersionManager(database=db, data_dir=root)
    return repo, vm


def _parse_csv_text(csv_text: str) -> pd.DataFrame:
    raw = csv_text.encode("utf-8")
    if len(raw) > MAX_CSV_BYTES:
        raise HTTPException(status_code=413, detail="Ukuran CSV versi maksimal 10 MB.")
    try:
        df = pd.read_csv(io.StringIO(csv_text))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"CSV tidak dapat dibaca: {exc}") from exc
    if df.empty and len(df.columns) == 0:
        raise HTTPException(status_code=400, detail="CSV kosong.")
    return df


@router.get("")
def list_server_projects() -> dict[str, Any]:
    repo, vm = _get_services()
    projects = repo.list_projects()
    enriched = []
    for proj in projects:
        pid = int(proj["id"])
        current = vm.get_current_version(pid)
        enriched.append(
            {
                **proj,
                "version_count": vm.version_count(pid),
                "current_version": asdict(current) if current else None,
            }
        )
    return _json_safe({"projects": enriched})


@router.post("")
async def create_server_project(request: Request) -> dict[str, Any]:
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Payload JSON tidak valid.") from exc
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Payload harus berupa objek JSON.")

    name = str(payload.get("name") or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Nama proyek wajib diisi.")

    description = str(payload.get("description") or "").strip() or None
    dataset_name = str(payload.get("dataset_name") or "").strip() or None
    csv_text = payload.get("csv_text")

    repo, vm = _get_services()
    project_id = repo.create_project(
        name=name,
        description=description,
        dataset_name=dataset_name,
    )

    initial_version = None
    if isinstance(csv_text, str) and csv_text.strip():
        df = _parse_csv_text(csv_text)
        ver = vm.create_initial_version(project_id=project_id, dataframe=df)
        initial_version = asdict(ver)

    project = repo.get_project(project_id)
    return _json_safe(
        {
            "project": project,
            "initial_version": initial_version,
        }
    )


@router.delete("/{project_id}")
def delete_server_project(project_id: int) -> dict[str, Any]:
    repo, vm = _get_services()
    if not repo.project_exists(project_id):
        raise HTTPException(status_code=404, detail="Proyek server tidak ditemukan.")
    vm.delete_project_versions(project_id)
    vm.delete_project_files(project_id)
    repo.delete_project(project_id)
    return {"deleted": True, "project_id": project_id}


@router.get("/{project_id}/versions")
def list_project_versions(project_id: int) -> dict[str, Any]:
    repo, vm = _get_services()
    if not repo.project_exists(project_id):
        raise HTTPException(status_code=404, detail="Proyek server tidak ditemukan.")
    versions = vm.list_versions(project_id)
    current = vm.get_current_version(project_id)
    trail = vm.get_trail(project_id)
    return _json_safe(
        {
            "project": repo.get_project(project_id),
            "current_version": asdict(current) if current else None,
            "versions": [asdict(v) for v in versions],
            "trail": [asdict(t) for t in trail],
        }
    )


@router.post("/{project_id}/versions")
async def save_project_version(project_id: int, request: Request) -> dict[str, Any]:
    repo, vm = _get_services()
    if not repo.project_exists(project_id):
        raise HTTPException(status_code=404, detail="Proyek server tidak ditemukan.")

    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Payload JSON tidak valid.") from exc
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Payload harus berupa objek JSON.")

    csv_text = payload.get("csv_text")
    if not isinstance(csv_text, str) or not csv_text.strip():
        raise HTTPException(status_code=400, detail="Isi `csv_text` wajib disertakan.")

    df = _parse_csv_text(csv_text)
    label = str(payload.get("label") or "Snapshot Web").strip()
    operation = str(payload.get("operation") or "web_clean").strip()
    params = payload.get("params") if isinstance(payload.get("params"), dict) else {}

    if not vm.has_versions(project_id):
        ver = vm.create_initial_version(project_id=project_id, dataframe=df)
    else:
        ver = vm.create_version(
            project_id=project_id,
            dataframe=df,
            label=label,
            operation=operation,
            parameters=params,
        )
    return _json_safe({"version": asdict(ver)})


@router.post("/{project_id}/versions/{version}/rollback")
def rollback_project_version(project_id: int, version: int) -> dict[str, Any]:
    repo, vm = _get_services()
    if not repo.project_exists(project_id):
        raise HTTPException(status_code=404, detail="Proyek server tidak ditemukan.")
    try:
        target = vm.rollback_to(project_id, version)
        df = vm.load_dataframe(project_id, version)
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    return _json_safe(
        {
            "current_version": asdict(target),
            "row_count": int(len(df)),
            "column_count": int(len(df.columns)),
            "csv_text": df.to_csv(index=False),
        }
    )


@router.get("/{project_id}/versions/{version}/download")
def download_project_version(project_id: int, version: int) -> Response:
    repo, vm = _get_services()
    if not repo.project_exists(project_id):
        raise HTTPException(status_code=404, detail="Proyek server tidak ditemukan.")
    try:
        df = vm.load_dataframe(project_id, version)
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    csv_bytes = df.to_csv(index=False).encode("utf-8")
    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="project_{project_id}_v{version}.csv"'
        },
    )
