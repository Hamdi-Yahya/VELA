"""Router for downloading and converting public datasets (Hugging Face, Kaggle, Zenodo, OpenML) into clean CSV."""

from __future__ import annotations

import io
import json
import re
import tempfile
import zipfile
from pathlib import Path
from typing import Any
from urllib.parse import quote

import httpx
import pandas as pd
from fastapi import APIRouter, HTTPException
from scipy.io import arff as scipy_arff
from starlette.concurrency import run_in_threadpool
from starlette.responses import Response

from app.dataset_search.kaggle import KaggleDatasetClient

router = APIRouter(prefix="/api/datasets/remote", tags=["dataset-download"])

MAX_REMOTE_BYTES = 25 * 1024 * 1024
MAX_OUTPUT_CSV_BYTES = 9 * 1024 * 1024
TABULAR_EXTS = (".csv", ".tsv", ".parquet", ".xlsx", ".xls", ".json", ".jsonl")
HTTP_HEADERS = {"User-Agent": "VELA-Research-Web/1.0"}


def _slugify_filename(name: str, fallback: str = "dataset") -> str:
    base = re.sub(r"\.[^.]+$", "", (name or "").strip())
    slug = re.sub(r"[^a-zA-Z0-9._-]+", "_", base).strip("._-")
    return f"{(slug or fallback)[:80]}.csv"


def _download_bytes_limited(url: str, max_bytes: int = MAX_REMOTE_BYTES, timeout: float = 45.0) -> bytes:
    buf = io.BytesIO()
    total = 0
    with httpx.Client(timeout=timeout, follow_redirects=True, headers=HTTP_HEADERS) as client:
        with client.stream("GET", url) as resp:
            resp.raise_for_status()
            cl = resp.headers.get("content-length")
            if cl and cl.isdigit() and int(cl) > max_bytes:
                raise HTTPException(
                    status_code=413,
                    detail="Ukuran file dataset publik terlalu besar (>25 MB) untuk diunduh otomatis. Unduh manual dari tautan sumber.",
                )
            for chunk in resp.iter_bytes(chunk_size=256 * 1024):
                if not chunk:
                    continue
                total += len(chunk)
                if total > max_bytes:
                    raise HTTPException(
                        status_code=413,
                        detail="Ukuran file dataset publik melebihi batas 25 MB. Unduh manual dari tautan sumber.",
                    )
                buf.write(chunk)
    return buf.getvalue()


def _parse_arff_to_df(raw_bytes: bytes) -> pd.DataFrame:
    text = raw_bytes.decode("utf-8", errors="replace")
    try:
        data, _meta = scipy_arff.loadarff(io.StringIO(text))
        df = pd.DataFrame(data)
        for col in df.columns:
            if df[col].dtype == object:
                df[col] = df[col].apply(
                    lambda v: v.decode("utf-8", errors="replace") if isinstance(v, (bytes, bytearray)) else v
                )
        return df
    except Exception:
        # Fallback simple ARFF parser for string/nominal/missing '?' rows
        attrs: list[str] = []
        rows: list[str] = []
        in_data = False
        for line in text.splitlines():
            s = line.strip()
            if not s or s.startswith("%"):
                continue
            low = s.lower()
            if in_data:
                if not s.startswith("{"):  # skip sparse ARFF lines if any
                    rows.append(s)
            elif low.startswith("@attribute"):
                m = re.match(r"@attribute\s+('([^']+)'|\"([^\"]+)\"|(\S+))", s, flags=re.IGNORECASE)
                if m:
                    attrs.append(m.group(2) or m.group(3) or m.group(4))
            elif low.startswith("@data"):
                in_data = True
        if not attrs or not rows:
            raise HTTPException(status_code=400, detail="Format ARFF OpenML tidak dapat dibaca sebagai tabel standar.")
        csv_buf = io.StringIO("\n".join(rows))
        return pd.read_csv(csv_buf, names=attrs, na_values=["?"], quotechar="'", on_bad_lines="skip")


def _tabular_bytes_to_df(raw: bytes, filename: str) -> pd.DataFrame:
    ext = Path(filename).suffix.lower()
    if ext == ".csv":
        try:
            return pd.read_csv(io.BytesIO(raw), low_memory=False)
        except Exception:
            return pd.read_csv(io.BytesIO(raw), sep=None, engine="python", encoding_errors="replace")
    if ext == ".tsv":
        return pd.read_csv(io.BytesIO(raw), sep="\t", low_memory=False)
    if ext == ".parquet":
        return pd.read_parquet(io.BytesIO(raw))
    if ext in {".xlsx", ".xls"}:
        return pd.read_excel(io.BytesIO(raw))
    if ext == ".jsonl":
        return pd.read_json(io.BytesIO(raw), lines=True)
    if ext == ".json":
        try:
            return pd.read_json(io.BytesIO(raw))
        except Exception:
            parsed = json.loads(raw.decode("utf-8", errors="replace"))
            if isinstance(parsed, dict):
                for key in ("data", "records", "rows", "items", "results"):
                    if isinstance(parsed.get(key), list):
                        return pd.json_normalize(parsed[key])
                return pd.json_normalize([parsed])
            return pd.json_normalize(parsed)
    if ext == ".arff":
        return _parse_arff_to_df(raw)
    raise HTTPException(status_code=400, detail=f"Format file '{ext or 'tidak dikenal'}' belum didukung untuk konversi CSV otomatis.")


def _df_to_safe_csv(df: pd.DataFrame) -> tuple[bytes, bool, int]:
    if df is None or df.empty:
        raise HTTPException(status_code=400, detail="Dataset publik yang diunduh kosong atau tidak memiliki baris tabular.")

    # Flatten nested dicts/lists so CSV stays clean and analyzable
    clean_df = df.copy()
    for col in clean_df.columns:
        if clean_df[col].dtype == object:
            sample = clean_df[col].dropna().head(5)
            if any(isinstance(v, (dict, list)) for v in sample):
                clean_df[col] = clean_df[col].apply(
                    lambda v: json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else v
                )

    truncated = False
    if len(clean_df) > 50_000:
        clean_df = clean_df.head(50_000)
        truncated = True

    csv_bytes = clean_df.to_csv(index=False).encode("utf-8")
    while len(csv_bytes) > MAX_OUTPUT_CSV_BYTES and len(clean_df) > 200:
        ratio = (MAX_OUTPUT_CSV_BYTES * 0.85) / max(len(csv_bytes), 1)
        next_rows = max(200, int(len(clean_df) * ratio))
        if next_rows >= len(clean_df):
            next_rows = max(200, len(clean_df) // 2)
        clean_df = clean_df.head(next_rows)
        truncated = True
        csv_bytes = clean_df.to_csv(index=False).encode("utf-8")

    return csv_bytes, truncated, int(len(clean_df))


def _fetch_huggingface(repo_id: str, fallback_name: str) -> tuple[bytes, str, bool, int]:
    repo = repo_id.removeprefix("hf-").strip()
    if not repo:
        raise HTTPException(status_code=400, detail="ID dataset Hugging Face tidak valid.")

    with httpx.Client(timeout=20.0, follow_redirects=True, headers=HTTP_HEADERS) as client:
        # 1. Inspect repo files for direct tabular files (CSV/TSV/Parquet/XLSX/JSON)
        candidates: list[dict[str, Any]] = []
        for tree_path in ("", "/data"):
            try:
                r = client.get(f"https://huggingface.co/api/datasets/{quote(repo, safe='/')}/tree/main{tree_path}")
                if r.status_code == 200 and isinstance(r.json(), list):
                    for item in r.json():
                        if not isinstance(item, dict) or item.get("type") != "file":
                            continue
                        p = str(item.get("path") or "")
                        ext = Path(p).suffix.lower()
                        if ext in TABULAR_EXTS:
                            size = int((item.get("lfs") or {}).get("size") or item.get("size") or 0)
                            candidates.append({"path": p, "ext": ext, "size": size})
            except Exception:
                continue

        # Prefer CSV/TSV first, reasonable size <= 20 MB
        small_candidates = [c for c in candidates if 0 <= c["size"] <= 20 * 1024 * 1024]
        if small_candidates:
            ext_rank = {e: idx for idx, e in enumerate(TABULAR_EXTS)}
            small_candidates.sort(key=lambda c: (ext_rank.get(c["ext"], 99), c["size"]))
            chosen = small_candidates[0]
            encoded_path = "/".join(quote(part, safe="") for part in chosen["path"].split("/"))
            dl_url = f"https://huggingface.co/datasets/{quote(repo, safe='/')}/resolve/main/{encoded_path}?download=true"
            raw = _download_bytes_limited(dl_url)
            df = _tabular_bytes_to_df(raw, chosen["path"])
            csv_bytes, trunc, rows = _df_to_safe_csv(df)
            return csv_bytes, _slugify_filename(Path(chosen["path"]).stem or fallback_name, "hf_dataset"), trunc, rows

        # 2. Try Hugging Face Datasets Server parquet endpoint
        try:
            pq_res = client.get("https://datasets-server.huggingface.co/parquet", params={"dataset": repo})
            if pq_res.status_code == 200:
                pq_files = pq_res.json().get("parquet_files") or []
                valid_pq = [f for f in pq_files if isinstance(f, dict) and f.get("url")]
                valid_pq.sort(key=lambda f: int(f.get("size") or 0))
                for f in valid_pq:
                    sz = int(f.get("size") or 0)
                    if sz <= 20 * 1024 * 1024:
                        raw = _download_bytes_limited(str(f["url"]))
                        df = pd.read_parquet(io.BytesIO(raw))
                        csv_bytes, trunc, rows = _df_to_safe_csv(df)
                        return csv_bytes, _slugify_filename(fallback_name or repo.split("/")[-1], "hf_dataset"), trunc, rows
        except Exception:
            pass

        # 3. Fallback: HF Datasets Server /splits + /rows (works even on multi-GB repos!)
        try:
            sp_res = client.get("https://datasets-server.huggingface.co/splits", params={"dataset": repo})
            if sp_res.status_code == 200:
                splits = sp_res.json().get("splits") or []
                if splits:
                    cfg = splits[0].get("config")
                    spl = splits[0].get("split")
                    all_rows: list[dict[str, Any]] = []
                    for offset in (0, 100, 200):
                        rr = client.get(
                            "https://datasets-server.huggingface.co/rows",
                            params={"dataset": repo, "config": cfg, "split": spl, "offset": offset, "length": 100},
                        )
                        if rr.status_code != 200:
                            break
                        batch = [entry.get("row") for entry in (rr.json().get("rows") or []) if isinstance(entry.get("row"), dict)]
                        if not batch:
                            break
                        all_rows.extend(batch)
                        if len(batch) < 100:
                            break
                    if all_rows:
                        df = pd.DataFrame(all_rows)
                        csv_bytes, _trunc, rows = _df_to_safe_csv(df)
                        return csv_bytes, _slugify_filename(fallback_name or repo.split("/")[-1], "hf_dataset"), True, rows
        except Exception:
            pass

    raise HTTPException(
        status_code=400,
        detail="Dataset Hugging Face ini tidak memiliki file tabel (CSV/Parquet) yang dapat diakses publik secara langsung atau memerlukan autentikasi token.",
    )


def _fetch_openml(raw_id: str, fallback_name: str) -> tuple[bytes, str, bool, int]:
    did = raw_id.removeprefix("oml-").strip()
    if not did.isdigit():
        raise HTTPException(status_code=400, detail="ID dataset OpenML tidak valid.")

    with httpx.Client(timeout=20.0, follow_redirects=True, headers=HTTP_HEADERS) as client:
        meta_res = client.get(f"https://www.openml.org/api/v1/json/data/{did}")
        if meta_res.status_code != 200:
            raise HTTPException(status_code=400, detail="Metadata dataset OpenML tidak ditemukan.")
        desc = meta_res.json().get("data_set_description") or {}
        ds_name = str(desc.get("name") or fallback_name or f"openml_{did}")
        parquet_url = desc.get("parquet_url")
        arff_url = desc.get("url")

    # Try parquet_url first if present
    if parquet_url:
        try:
            raw = _download_bytes_limited(str(parquet_url))
            df = pd.read_parquet(io.BytesIO(raw))
            csv_bytes, trunc, rows = _df_to_safe_csv(df)
            return csv_bytes, _slugify_filename(ds_name, f"openml_{did}"), trunc, rows
        except HTTPException:
            raise
        except Exception:
            pass

    if arff_url:
        raw = _download_bytes_limited(str(arff_url))
        df = _parse_arff_to_df(raw)
        csv_bytes, trunc, rows = _df_to_safe_csv(df)
        return csv_bytes, _slugify_filename(ds_name, f"openml_{did}"), trunc, rows

    raise HTTPException(status_code=400, detail="Tautan unduh OpenML tidak tersedia untuk dataset ini.")


def _fetch_zenodo(raw_id: str, fallback_name: str) -> tuple[bytes, str, bool, int]:
    rid = raw_id.removeprefix("zen-").strip()
    if not rid:
        raise HTTPException(status_code=400, detail="ID record Zenodo tidak valid.")

    with httpx.Client(timeout=20.0, follow_redirects=True, headers=HTTP_HEADERS) as client:
        r = client.get(f"https://zenodo.org/api/records/{quote(rid, safe='')}")
        if r.status_code != 200:
            raise HTTPException(status_code=400, detail="Record Zenodo tidak ditemukan atau akses dibatasi.")
        record = r.json()
        files = record.get("files") or []

    tabular_files = []
    zip_files = []
    for f in files:
        key = str(f.get("key") or "")
        ext = Path(key).suffix.lower()
        dl = (f.get("links") or {}).get("self")
        sz = int(f.get("size") or 0)
        if not dl or sz > MAX_REMOTE_BYTES:
            continue
        if ext in TABULAR_EXTS:
            tabular_files.append({"key": key, "ext": ext, "url": dl, "size": sz})
        elif ext == ".zip":
            zip_files.append({"key": key, "url": dl, "size": sz})

    if tabular_files:
        ext_rank = {e: idx for idx, e in enumerate(TABULAR_EXTS)}
        tabular_files.sort(key=lambda x: (ext_rank.get(x["ext"], 99), x["size"]))
        chosen = tabular_files[0]
        raw = _download_bytes_limited(chosen["url"])
        df = _tabular_bytes_to_df(raw, chosen["key"])
        csv_bytes, trunc, rows = _df_to_safe_csv(df)
        return csv_bytes, _slugify_filename(Path(chosen["key"]).stem or fallback_name, f"zenodo_{rid}"), trunc, rows

    if zip_files:
        zip_files.sort(key=lambda x: x["size"])
        raw_zip = _download_bytes_limited(zip_files[0]["url"])
        with zipfile.ZipFile(io.BytesIO(raw_zip)) as zf:
            members = [
                m for m in zf.infolist()
                if not m.is_dir() and Path(m.filename).suffix.lower() in TABULAR_EXTS
            ]
            if members:
                members.sort(key=lambda m: (0 if m.filename.lower().endswith(".csv") else 1, -m.file_size))
                chosen_m = members[0]
                raw = zf.read(chosen_m)
                df = _tabular_bytes_to_df(raw, chosen_m.filename)
                csv_bytes, trunc, rows = _df_to_safe_csv(df)
                return csv_bytes, _slugify_filename(Path(chosen_m.filename).stem or fallback_name, f"zenodo_{rid}"), trunc, rows

    raise HTTPException(
        status_code=400,
        detail="Record Zenodo ini tidak mengandung file tabel (CSV/TSV/Excel/JSON/Parquet) berukuran ≤25 MB yang dapat diproses otomatis.",
    )


def _fetch_kaggle(raw_id: str, fallback_name: str) -> tuple[bytes, str, bool, int]:
    ref = raw_id.removeprefix("kg-").removeprefix("kaggle:").strip()
    if "/" not in ref:
        raise HTTPException(status_code=400, detail="Referensi dataset Kaggle tidak valid.")

    with tempfile.TemporaryDirectory(prefix="vela-kg-") as tmp_str:
        client = KaggleDatasetClient()
        try:
            files = client.download_dataset_files(ref, Path(tmp_str))
        except Exception as exc:
            msg = str(exc)
            if "401" in msg or "403" in msg or "Unauthorized" in msg or "Forbidden" in msg:
                raise HTTPException(
                    status_code=400,
                    detail="Dataset Kaggle ini memerlukan kredensial API Kaggle (KAGGLE_USERNAME & KAGGLE_KEY di .env) atau persetujuan aturan di situs Kaggle. Gunakan tombol 'Buka sumber' lalu unggah file CSV-nya di Overview.",
                ) from exc
            raise HTTPException(
                status_code=400,
                detail=f"Gagal mengunduh dataset Kaggle: {msg}",
            ) from exc

        tabular = [p for p in files if p.suffix.lower() in TABULAR_EXTS]
        if not tabular:
            raise HTTPException(
                status_code=400,
                detail="Arsip Kaggle berhasil diunduh, tetapi tidak berisi file tabel (CSV/TSV/Excel/Parquet/JSON).",
            )
        chosen = tabular[0]
        df = _tabular_bytes_to_df(chosen.read_bytes(), chosen.name)
        csv_bytes, trunc, rows = _df_to_safe_csv(df)
        return csv_bytes, _slugify_filename(chosen.stem or fallback_name, ref.split("/")[-1]), trunc, rows


def _fetch_remote_sync(source: str, dataset_id: str, name: str) -> tuple[bytes, str, bool, int]:
    src = source.strip().lower()
    if src == "huggingface":
        return _fetch_huggingface(dataset_id, name)
    if src == "openml":
        return _fetch_openml(dataset_id, name)
    if src == "zenodo":
        return _fetch_zenodo(dataset_id, name)
    if src == "kaggle":
        return _fetch_kaggle(dataset_id, name)
    raise HTTPException(status_code=400, detail=f"Sumber dataset '{source}' tidak didukung.")


@router.get("/download")
async def download_remote_dataset(
    source: str,
    id: str,
    name: str = "",
) -> Response:
    """Download a public dataset from Hugging Face, OpenML, Zenodo, or Kaggle and return clean UTF-8 CSV."""
    try:
        csv_bytes, filename, truncated, rows = await run_in_threadpool(
            _fetch_remote_sync, source, id, name
        )
    except HTTPException:
        raise
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Repositori {source} menolak permintaan unduhan (HTTP {exc.response.status_code}). Coba unduh manual lewat tombol 'Buka sumber'.",
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail=f"Tidak dapat mengunduh dataset otomatis dari {source}: {exc}",
        ) from exc

    return Response(
        content=csv_bytes,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Vela-Filename": filename,
            "X-Vela-Source": source.strip().lower(),
            "X-Vela-Truncated": "true" if truncated else "false",
            "X-Vela-Rows": str(rows),
            "Cache-Control": "no-store",
        },
    )
