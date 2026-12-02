"""Shared helpers for bounded, disk-backed request uploads."""

from __future__ import annotations

import tempfile
from pathlib import Path

from fastapi import HTTPException, Request

MAX_UPLOAD_BYTES = 300 * 1024 * 1024
MAX_VISION_UPLOAD_BYTES = 500 * 1024 * 1024


async def stream_request_to_temp(
    request: Request,
    *,
    prefix: str,
    suffix: str,
    limit_bytes: int = MAX_UPLOAD_BYTES,
) -> Path:
    """Write request chunks directly to disk, enforcing a size limit."""
    temporary_path: Path | None = None
    total_bytes = 0
    try:
        with tempfile.NamedTemporaryFile(prefix=prefix, suffix=suffix, delete=False) as target:
            temporary_path = Path(target.name)
            async for chunk in request.stream():
                total_bytes += len(chunk)
                if total_bytes > limit_bytes:
                    raise HTTPException(
                        status_code=413,
                        detail=f"Ukuran unggahan melebihi batas {limit_bytes // (1024 * 1024)} MB.",
                    )
                target.write(chunk)
        if total_bytes == 0:
            raise HTTPException(status_code=400, detail="File yang diunggah kosong.")
        return temporary_path
    except Exception:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)
        raise
