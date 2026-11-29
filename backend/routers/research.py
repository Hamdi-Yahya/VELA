"""Router wrappers for academic insights and journal verification."""

from __future__ import annotations

import json
import math
from typing import Any

from fastapi import APIRouter, HTTPException, Request

from app.research.gap_analyzer import ResearchGapAnalyzer
from app.research.journal_index_verifier import JournalIndexVerifier
from app.research.landscape import ResearchLandscapeAnalyzer
from app.research.sinta_verifier import SintaVerifier
from app.research.trend_analyzer import ResearchTrendAnalyzer
from backend.routers.jobs import submit_job, update_job

router = APIRouter(prefix="/api/research", tags=["research"])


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


@router.post("/insights")
async def compute_research_insights(request: Request) -> dict[str, Any]:
    """Compute landscape, publication trends, and research gaps from provided papers."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Body permintaan tidak valid.") from exc

    papers = payload.get("papers") if isinstance(payload, dict) else None
    if not isinstance(papers, list) or not papers:
        raise HTTPException(status_code=400, detail="Daftar paper tidak boleh kosong.")
    ml_result = payload.get("ml_result") if isinstance(payload.get("ml_result"), dict) else None

    landscape = ResearchLandscapeAnalyzer().analyze(papers, ml_result=ml_result)
    trend = ResearchTrendAnalyzer().analyze(papers, landscape=landscape)
    gaps = ResearchGapAnalyzer().analyze(papers, ml_result=ml_result, landscape=landscape)
    return _json_safe({"landscape": landscape, "trend": trend, "gaps": gaps})


def _extract_issns(item: dict[str, Any]) -> list[str]:
    issns: list[str] = []
    if isinstance(item.get("issns"), list):
        issns.extend(str(v) for v in item["issns"] if v)
    if item.get("issn"):
        issns.append(str(item["issn"]))
    return issns


@router.post("/journals/sinta")
async def verify_journals_sinta(request: Request) -> dict[str, Any]:
    """Verify one or more journals against the official SINTA directory."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Body permintaan tidak valid.") from exc

    journals = payload.get("journals") if isinstance(payload, dict) else None
    if not isinstance(journals, list) or not journals:
        raise HTTPException(status_code=400, detail="Daftar jurnal tidak boleh kosong.")
    journals = journals[:40]

    def _verify_one(item: dict[str, Any]) -> dict[str, Any]:
        verifier = SintaVerifier()
        res = verifier.verify(
            issn_list=_extract_issns(item),
            journal_name=str(item.get("name") or item.get("venue") or "").strip() or None,
            article_year=item.get("year"),
            article_doi=item.get("doi"),
        )
        return {
            "key": item.get("key") or item.get("name") or item.get("issn") or "",
            **res.to_dict(),
        }

    if len(journals) == 1:
        return _json_safe({"mode": "direct", "results": [_verify_one(journals[0])]})

    def _worker(job_id: str, cancel_event) -> dict[str, Any]:
        results: list[dict[str, Any]] = []
        total = len(journals)
        for idx, item in enumerate(journals, start=1):
            if cancel_event.is_set():
                break
            label = str(item.get("name") or item.get("venue") or "Jurnal")[:60]
            update_job(
                job_id,
                phase="Memeriksa direktori SINTA",
                done=idx - 1,
                total=total,
                message=f"Memeriksa {idx} dari {total}: {label}",
            )
            results.append(_verify_one(item))
        return _json_safe({"results": results})

    job_id = submit_job("Memeriksa SINTA", _worker)
    return {"mode": "job", "job_id": job_id}


@router.post("/journals/index")
async def verify_journals_index(request: Request) -> dict[str, Any]:
    """Verify journal indexing in DOAJ, Scopus (if configured), and OpenAlex lists."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Body permintaan tidak valid.") from exc

    journals = payload.get("journals") if isinstance(payload, dict) else None
    if not isinstance(journals, list) or not journals:
        raise HTTPException(status_code=400, detail="Daftar jurnal tidak boleh kosong.")
    journals = journals[:40]

    def _verify_one(verifier: JournalIndexVerifier, item: dict[str, Any]) -> dict[str, Any]:
        issns = _extract_issns(item)
        res = verifier.verify(issns)
        return {
            "key": item.get("key") or item.get("name") or item.get("issn") or "",
            **res,
        }

    if len(journals) == 1:
        verifier = JournalIndexVerifier()
        return _json_safe({"mode": "direct", "results": [_verify_one(verifier, journals[0])]})

    def _worker(job_id: str, cancel_event) -> dict[str, Any]:
        verifier = JournalIndexVerifier()
        results: list[dict[str, Any]] = []
        total = len(journals)
        for idx, item in enumerate(journals, start=1):
            if cancel_event.is_set():
                break
            label = str(item.get("name") or item.get("venue") or "Jurnal")[:60]
            update_job(
                job_id,
                phase="Memeriksa indeks jurnal",
                done=idx - 1,
                total=total,
                message=f"Memeriksa {idx} dari {total}: {label}",
            )
            results.append(_verify_one(verifier, item))
        return _json_safe({"results": results})

    job_id = submit_job("Memeriksa indeks jurnal", _worker)
    return {"mode": "job", "job_id": job_id}

