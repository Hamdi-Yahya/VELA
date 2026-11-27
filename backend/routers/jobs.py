"""In-memory background job manager for long-running web API tasks."""

from __future__ import annotations

import threading
import time
import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Callable

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/api/jobs", tags=["jobs"])

JOB_TTL_SECONDS = 15 * 60
_executor = ThreadPoolExecutor(max_workers=2)
_jobs_lock = threading.Lock()
_jobs: dict[str, dict[str, Any]] = {}


def _prune_expired_jobs(now: float) -> None:
    """Remove completed or failed jobs older than the configured TTL."""
    expired = [
        job_id
        for job_id, job in _jobs.items()
        if job["status"] in {"done", "failed", "cancelled"}
        and now - job["updated_at"] >= JOB_TTL_SECONDS
    ]
    for job_id in expired:
        _jobs.pop(job_id, None)


def create_job(initial_phase: str = "Menyiapkan proses") -> tuple[str, threading.Event]:
    """Register a new job entry and return its ID and cancellation event."""
    now = time.monotonic()
    job_id = uuid.uuid4().hex[:12]
    cancel_event = threading.Event()
    with _jobs_lock:
        _prune_expired_jobs(now)
        _jobs[job_id] = {
            "job_id": job_id,
            "status": "running",
            "phase": initial_phase,
            "progress": {"done": 0, "total": 100, "message": initial_phase},
            "result": None,
            "error": None,
            "cancel_event": cancel_event,
            "updated_at": now,
        }
    return job_id, cancel_event


def update_job(
    job_id: str,
    *,
    phase: str | None = None,
    done: int | None = None,
    total: int | None = None,
    message: str | None = None,
) -> None:
    """Update progress metadata for an active job."""
    with _jobs_lock:
        job = _jobs.get(job_id)
        if not job or job["status"] != "running":
            return
        if phase is not None:
            job["phase"] = phase
        progress = job["progress"]
        if done is not None:
            progress["done"] = done
        if total is not None:
            progress["total"] = total
        if message is not None:
            progress["message"] = message
        job["updated_at"] = time.monotonic()


def complete_job(job_id: str, result: Any) -> None:
    """Mark a job as finished and store its JSON-safe result."""
    with _jobs_lock:
        job = _jobs.get(job_id)
        if not job:
            return
        if job["cancel_event"].is_set():
            job["status"] = "cancelled"
        else:
            job["status"] = "done"
            job["phase"] = "Selesai"
            total = job["progress"].get("total") or 100
            job["progress"] = {"done": total, "total": total, "message": "Selesai"}
            job["result"] = result
        job["updated_at"] = time.monotonic()


def fail_job(job_id: str, error: str) -> None:
    """Mark a job as failed with a readable message."""
    with _jobs_lock:
        job = _jobs.get(job_id)
        if not job:
            return
        if job["cancel_event"].is_set():
            job["status"] = "cancelled"
        else:
            job["status"] = "failed"
            job["error"] = error
        job["updated_at"] = time.monotonic()


def submit_job(
    initial_phase: str,
    worker: Callable[[str, threading.Event], Any],
) -> str:
    """Submit a synchronous worker callable to the background executor."""
    job_id, cancel_event = create_job(initial_phase)

    def _run() -> None:
        try:
            result = worker(job_id, cancel_event)
            complete_job(job_id, result)
        except Exception as exc:
            fail_job(job_id, str(exc))

    _executor.submit(_run)
    return job_id


@router.get("/{job_id}")
def get_job_status(job_id: str) -> dict[str, Any]:
    """Return current status, phase, progress, result, or error for a job."""
    with _jobs_lock:
        _prune_expired_jobs(time.monotonic())
        job = _jobs.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job tidak ditemukan atau sudah kedaluwarsa.")
        return {
            "job_id": job["job_id"],
            "status": job["status"],
            "phase": job["phase"],
            "progress": dict(job["progress"]),
            "result": job["result"],
            "error": job["error"],
        }


@router.delete("/{job_id}")
def cancel_job(job_id: str) -> dict[str, str]:
    """Request cancellation for a running job."""
    with _jobs_lock:
        job = _jobs.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job tidak ditemukan.")
        job["cancel_event"].set()
        if job["status"] == "running":
            job["status"] = "cancelled"
            job["phase"] = "Dibatalkan"
            job["updated_at"] = time.monotonic()
        return {"job_id": job_id, "status": job["status"]}

