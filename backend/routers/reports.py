"""Router wrapper for server-side ReportGenerator (HTML report with embedded charts)."""

from __future__ import annotations

import json
import re
from typing import Any

from fastapi import APIRouter, HTTPException, Request
from starlette.responses import Response

from app.reports.generator import ReportGenerator

router = APIRouter(prefix="/api/reports", tags=["reports"])


def _safe_filename(name: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "_", (name or "laporan_vela").strip()).strip("._")
    return f"{cleaned or 'laporan_vela'}.html"


@router.post("/generate")
async def generate_server_report(
    request: Request,
    download: bool = False,
) -> Any:
    """Generate a self-contained HTML report using Desktop's app.reports.generator.ReportGenerator."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Payload JSON laporan tidak valid.") from exc
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Payload laporan harus berupa objek JSON.")

    dataset_name = str(payload.get("dataset_name") or "Dataset").strip() or "Dataset"
    analysis_data = payload.get("analysis_data") if isinstance(payload.get("analysis_data"), dict) else {}
    ml_data = payload.get("ml_data") if isinstance(payload.get("ml_data"), dict) else {}
    research_data = payload.get("research_data") if isinstance(payload.get("research_data"), dict) else {}
    ai_synthesis = str(payload.get("ai_synthesis") or "")
    metadata = payload.get("metadata") if isinstance(payload.get("metadata"), dict) else {}

    try:
        generator = ReportGenerator()
        html_content = generator.generate(
            dataset_name=dataset_name,
            analysis_data=analysis_data,
            ml_data=ml_data,
            research_data=research_data,
            ai_synthesis=ai_synthesis,
            metadata=metadata,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Gagal membuat laporan server: {exc}") from exc

    out_name = _safe_filename(f"laporan_{dataset_name}")
    if download:
        return Response(
            content=html_content.encode("utf-8"),
            media_type="text/html; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{out_name}"'},
        )

    return json.loads(
        json.dumps(
            {
                "filename": out_name,
                "generator": "app.reports.generator.ReportGenerator",
                "size_bytes": len(html_content.encode("utf-8")),
                "html": html_content,
            }
        )
    )
