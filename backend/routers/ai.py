"""Router wrapper for Tanya DORA/VELA AI Studio, RAG Pipeline, DKB, TDID, TDEB, and Fine-Tuning preflight."""

from __future__ import annotations

import base64
import json
import os
import re
import tempfile
from dataclasses import asdict
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Request

from app.ai.evaluation_benchmark import (
    BenchmarkError,
    TDEBBenchmarkBuilder,
    TDEBBenchmarkStore,
)
from app.ai.fine_tuning import FineTuningConfig, detect_training_hardware
from app.ai.knowledge_base import (
    DoraKnowledgeBase,
    KnowledgeBaseError,
    KnowledgeDocumentMetadata,
)
from app.ai.llm_manager import LocalLLMError, OllamaLLMManager
from app.ai.model_versioning import ModelVersionStore
from app.ai.rag_pipeline import RAGPipeline
from app.ai.tdid_dataset import TDIDDatasetBuilder, TDIDVersionStore

router = APIRouter(prefix="/api/ai", tags=["ai"])

MAX_DKB_UPLOAD_BYTES = 16 * 1024 * 1024


def _json_safe(value: Any) -> Any:
    return json.loads(json.dumps(value, default=str))


def _ai_root_dir() -> Path:
    custom = os.getenv("VELA_DATA_DIR", "").strip()
    if custom:
        root = Path(custom).expanduser().resolve() / "tanya_dora"
    else:
        from app.core.config import get_data_dir

        root = get_data_dir() / "tanya_dora"
    root.mkdir(parents=True, exist_ok=True)
    return root


def _get_kb() -> DoraKnowledgeBase:
    return DoraKnowledgeBase(storage_dir=_ai_root_dir() / "knowledge")


def _get_model_store() -> ModelVersionStore:
    return ModelVersionStore(storage_dir=_ai_root_dir() / "models")


def _get_tdid_store() -> TDIDVersionStore:
    return TDIDVersionStore(storage_dir=_ai_root_dir() / "tdid")


def _get_tdeb_store() -> TDEBBenchmarkStore:
    return TDEBBenchmarkStore(storage_dir=_ai_root_dir() / "tdeb")


def _local_knowledge_answer(question: str) -> str | None:
    """Ported from Desktop Tanya DORA local knowledge base (commit f061675) without PySide6 dependency."""
    normalized = re.sub(r"[^a-z0-9]+", " ", str(question or "").casefold()).strip()
    terms = set(normalized.split())

    rules: list[tuple[tuple[str, ...], str]] = [
        (
            ("siapa pembuatmu", "siapa pembuat kamu", "siapa yang membuatmu", "siapa penciptamu", "siapa pembuat dora"),
            "Saya Tanya VELA / DORA, asisten riset & eksplorasi data yang dikembangkan berdasarkan arsitektur DORA oleh Prof. Muis & tim VELA.",
        ),
        (
            ("exploratory data analysis", "analisis eksplorasi"),
            "EDA adalah eksplorasi awal untuk memahami bentuk dan kualitas data: tipe kolom, distribusi, nilai kosong, duplikat, nilai ekstrem, dan hubungan antarvariabel. EDA membentuk pertanyaan lanjutan, tetapi pola awal belum membuktikan sebab-akibat.",
        ),
        (
            ("mean", "rata rata", "median", "nilai tengah", "modus"),
            "Mean adalah rata-rata semua nilai (peka terhadap outlier), median adalah nilai tengah setelah data diurutkan (lebih tahan outlier), dan modus adalah nilai yang paling sering muncul. Pilih ringkasan sesuai bentuk distribusi dan pertanyaan.",
        ),
        (
            ("korelasi", "correlation", "sebab akibat", "kausalitas"),
            "Korelasi menunjukkan keterkaitan statistik antara dua variabel, tetapi tidak membuktikan sebab-akibat. Faktor ketiga (confounder) atau kebetulan dapat menjelaskan hubungan; klaim kausal memerlukan rancangan studi yang sesuai.",
        ),
        (
            ("analitik deskriptif", "analitik diagnostik", "analitik prediktif", "analitik preskriptif"),
            "Analitik deskriptif merangkum apa yang terjadi; diagnostik mencari kemungkinan alasan; prediktif memperkirakan hasil yang belum diketahui; preskriptif membandingkan tindakan yang mungkin. Prediksi tidak otomatis menjelaskan sebab.",
        ),
        (
            ("tahapan data science", "alur data science", "workflow data science"),
            "Alur data science dimulai dari merumuskan masalah, memahami sumber serta variabel, memuat dan memeriksa kualitas data, membersihkan secara terdokumentasi, melakukan EDA, membangun analisis/model, mengevaluasi hasil, lalu menyampaikan temuan beserta batasannya.",
        ),
        (
            ("populasi", "sampel", "sampling bias", "bias sampel"),
            "Populasi adalah seluruh kelompok sasaran, sedangkan sampel adalah bagian yang diamati. Jika pemilihan sampel tidak mewakili populasi, kesimpulan dapat bias—ukuran sampel besar saja tidak menjamin keterwakilan.",
        ),
        (
            ("grafik", "visualisasi", "histogram", "boxplot", "scatter plot", "bar chart"),
            "Pilih grafik berdasarkan pertanyaan: histogram untuk distribusi angka, boxplot untuk sebaran dan nilai ekstrem, scatter plot untuk hubungan dua variabel numerik, bar chart untuk membandingkan kategori, dan line chart untuk pola sepanjang waktu.",
        ),
        (
            ("etika data", "privasi data", "bias data", "data pribadi"),
            "Analisis data yang bertanggung jawab menjaga privasi dan izin penggunaan, mengumpulkan data secukupnya, memeriksa bias serta dampaknya pada kelompok berbeda, dan menjelaskan batasan hasil secara jujur.",
        ),
        (
            ("data science dan data analytics", "data science vs data analytics", "beda data science", "perbedaan data science"),
            "Data science adalah bidang luas yang merumuskan masalah dan memakai data untuk menghasilkan bukti atau keputusan. Data analytics berfokus pada pemeriksaan dan komunikasi temuan. Keduanya saling melengkapi.",
        ),
        (
            ("data engineering", "data engineer"),
            "Data engineering membangun dan merawat alur, penyimpanan, serta infrastruktur agar data tersedia dan andal. Data science memanfaatkan data tersebut untuk menjawab pertanyaan melalui eksplorasi, statistika, eksperimen, atau model.",
        ),
        (
            ("kualitas data", "data quality", "data bersih", "membersihkan data"),
            "Periksa kualitas data dari sisi akurasi, kelengkapan, konsistensi, keunikan, validitas, dan ketepatan waktu. Catat setiap transformasi dan jangan menghapus nilai hanya karena tampak ekstrem.",
        ),
        (
            ("nominal", "ordinal", "skala interval", "skala rasio"),
            "Nominal: kategori tanpa urutan (jenis produk); ordinal: punya urutan tanpa jarak pasti (tingkat kepuasan); interval: jarak bermakna tanpa nol absolut (Celsius); rasio: punya nol absolut (berat/umur).",
        ),
        (
            ("data primer", "data sekunder", "sumber data"),
            "Data primer dikumpulkan langsung untuk pertanyaan riset saat ini; data sekunder dikumpulkan sebelumnya untuk tujuan lain. Periksa metode pengumpulan, cakupan, periode, definisi variabel, izin, dan potensi bias.",
        ),
        (
            ("data deskriptif", "statistik deskriptif", "statistik inferensial", "inferensial"),
            "Statistik deskriptif merangkum data yang diamati (mean, median, sebaran). Statistik inferensial memakai sampel untuk menguji klaim atau mengestimasi parameter populasi sehingga selalu disertai ketidakpastian dan asumsi.",
        ),
        (
            ("p value", "nilai p", "p-value"),
            "P-value adalah peluang memperoleh hasil setidaknya se-ekstrem yang diamati bila hipotesis nol dan asumsi uji berlaku. P-value bukan peluang hipotesis nol benar dan bukan ukuran besar efek praktis.",
        ),
        (
            ("interval kepercayaan", "confidence interval"),
            "Interval kepercayaan menyampaikan ketidakpastian estimasi. Dalam tafsir frequentist 95%, jika pengambilan sampel diulang berkali-kali, sekitar 95% interval akan mencakup parameter sebenarnya.",
        ),
        (
            ("hipotesis nol", "uji hipotesis", "hipotesis alternatif"),
            "Uji hipotesis membandingkan hipotesis nol dengan alternatif berdasarkan statistik uji dan asumsi. Tetapkan rancangan sebelum melihat hasil dan laporkan ukuran efek selain keputusan signifikan/tidak.",
        ),
        (
            ("simpangan baku", "standar deviasi", "varians", "variance", "iqr", "kuartil"),
            "Varians dan simpangan baku mengukur sebaran terhadap mean (peka nilai ekstrem); IQR (Q3–Q1) merangkum 50% data tengah dan lebih tahan outlier.",
        ),
        (
            ("unit analisis", "satu baris", "observasi"),
            "Unit analisis menjelaskan entitas yang diwakili satu baris (orang, transaksi, produk, hari). Pastikan unit, periode, dan satuan konsisten sebelum agregasi atau pemodelan.",
        ),
        (
            ("reproducibility", "reproducible", "analisis dapat diulang"),
            "Analisis yang reproducible mencatat sumber dan versi data, definisi variabel, langkah pembersihan, parameter, seed acak, dan kode tanpa membuka data pribadi.",
        ),
        (
            ("supervised learning", "unsupervised learning", "supervised dan unsupervised"),
            "Supervised learning belajar dari contoh bertarget (klasifikasi, regresi). Unsupervised learning mencari struktur tanpa target (clustering, deteksi anomali).",
        ),
        (
            ("semi supervised", "self supervised", "reinforcement learning"),
            "Semi-supervised memakai sedikit label bersama banyak data tanpa label; self-supervised membentuk target dari data itu sendiri; reinforcement learning belajar dari aksi dan reward.",
        ),
        (
            ("train validation test", "train test split", "pembagian data"),
            "Data train untuk mempelajari parameter, validation/cross-validation untuk memilih konfigurasi, dan test akhir untuk mengukur generalisasi tanpa dipakai berulang untuk tuning.",
        ),
        (
            ("overfitting", "overfit", "underfitting", "underfit"),
            "Overfitting: model terlalu menghafal data latih sehingga turun di data baru. Underfitting: model belum menangkap pola utama. Bandingkan metrik train vs validasi serta cek kebocoran data.",
        ),
        (
            ("cross validation", "validasi silang"),
            "Cross-validation membagi data latih menjadi beberapa fold untuk evaluasi lebih stabil. Seluruh preprocessing yang belajar dari data (imputasi, scaling, seleksi fitur) wajib dilakukan di dalam tiap fold.",
        ),
        (
            ("data leakage", "kebocoran data", "leakage"),
            "Data leakage terjadi bila informasi yang tidak tersedia saat prediksi nyata bocor ke pelatihan (mis. target masuk fitur atau scaling dihitung sebelum split). Selalu split dulu, lalu fit preprocessing hanya di train.",
        ),
        (
            ("accuracy", "precision", "recall", "f1 score"),
            "Accuracy adalah proporsi prediksi benar (bisa menipu pada kelas timpang). Precision: ketepatan prediksi positif; Recall: cakupan kasus positif; F1: rata-rata harmonik keduanya.",
        ),
        (
            ("mae", "rmse", "r squared", "metrik regresi"),
            "MAE mengukur rata-rata kesalahan absolut dalam satuan target; RMSE memberi penalti lebih besar pada kesalahan besar; R² membandingkan kecocokan terhadap baseline mean.",
        ),
        (
            ("hyperparameter", "tuning model", "tuning hyperparameter"),
            "Parameter dipelajari dari data, sedangkan hyperparameter (mis. kedalaman pohon, learning rate) ditetapkan sebelum pelatihan dan dituning memakai validasi/cross-validation.",
        ),
        (
            ("kelas tidak seimbang", "class imbalance", "imbalanced data"),
            "Pada kelas tidak seimbang, gunakan confusion matrix, precision, recall, F1, dan PR-AUC. Jika memakai resampling (SMOTE/undersampling), lakukan hanya di dalam split train.",
        ),
        (
            ("confusion matrix", "matriks kebingungan"),
            "Confusion matrix merangkum TP, FP, TN, dan FN per kelas agar kita memahami jenis kesalahan spesifik dan memilih threshold yang tepat.",
        ),
        (
            ("roc auc", "pr auc", "area under curve"),
            "ROC-AUC & PR-AUC menilai kemampuan ranking model di berbagai threshold. PR-AUC lebih informatif untuk kelas positif langka; threshold operasional tetap ditentukan berdasarkan biaya kesalahan.",
        ),
        (
            ("random forest", "gradient boosting", "boosting", "bagging", "decision tree"),
            "Decision tree membentuk aturan bercabang; Random Forest menggabungkan banyak pohon secara paralel (bagging); Gradient Boosting membangun pohon bertahap untuk memperbaiki galat sebelumnya.",
        ),
        (
            ("pca", "principal component analysis", "analisis komponen utama"),
            "PCA mereduksi dimensi dengan memproyeksikan variasi terbesar ke komponen ortogonal baru. Peka terhadap skala fitur dan mengurangi interpretabilitas kolom asli.",
        ),
        (
            ("data drift", "concept drift"),
            "Data drift adalah pergeseran distribusi fitur input; concept drift adalah perubahan hubungan antara fitur dan target seiring waktu. Keduanya perlu dipantau pasca-deployment.",
        ),
    ]

    if "eda" in terms:
        return rules[1][1]
    for keywords, reply in rules:
        if any(k in normalized for k in keywords):
            return reply
    return None


@router.get("/dkb")
def list_dkb_documents(category: str | None = None) -> dict[str, Any]:
    """List indexed documents in Dora Knowledge Base (DKB)."""
    kb = _get_kb()
    docs = kb.list_documents(category=category or None)
    return _json_safe(
        {
            "documents": [asdict(doc) for doc in docs],
            "total_documents": len(docs),
            "total_chunks": sum(doc.chunk_count for doc in docs),
            "categories": sorted(DoraKnowledgeBase.CATEGORIES),
            "supported_extensions": sorted(DoraKnowledgeBase.SUPPORTED_EXTENSIONS),
        }
    )


@router.post("/dkb/documents")
async def import_dkb_document(request: Request) -> dict[str, Any]:
    """Upload and index a text/markdown/HTML/PDF/DOCX document into DKB."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Payload JSON tidak valid.") from exc
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Payload harus berupa objek JSON.")

    raw_name = str(payload.get("filename") or "dokumen.txt").replace("\\", "/")
    safe_name = Path(raw_name).name or "dokumen.txt"
    suffix = Path(safe_name).suffix.lower() or ".txt"
    if suffix not in DoraKnowledgeBase.SUPPORTED_EXTENSIONS:
        supported = ", ".join(sorted(DoraKnowledgeBase.SUPPORTED_EXTENSIONS))
        raise HTTPException(
            status_code=400,
            detail=f"Format dokumen tidak didukung ({suffix}). Gunakan: {supported}.",
        )

    content_bytes: bytes
    if isinstance(payload.get("content_base64"), str) and payload["content_base64"].strip():
        b64 = payload["content_base64"].strip()
        if "," in b64 and b64.startswith("data:"):
            b64 = b64.split(",", 1)[1]
        try:
            content_bytes = base64.b64decode(b64)
        except Exception as exc:
            raise HTTPException(status_code=400, detail="Isi base64 dokumen tidak valid.") from exc
    elif isinstance(payload.get("content_text"), str) and payload["content_text"].strip():
        content_bytes = payload["content_text"].encode("utf-8")
    else:
        raise HTTPException(status_code=400, detail="Isi dokumen (content_text atau content_base64) wajib diisi.")

    if len(content_bytes) > MAX_DKB_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Ukuran dokumen DKB maksimal 16 MB.")

    pub_year_raw = payload.get("publication_year")
    pub_year: int | None = None
    if pub_year_raw is not None and str(pub_year_raw).strip() != "":
        try:
            pub_year = int(pub_year_raw)
        except (TypeError, ValueError) as exc:
            raise HTTPException(status_code=400, detail="Tahun terbit harus berupa angka bulat.") from exc

    category = str(payload.get("category") or "dora_documentation").strip()
    if category not in DoraKnowledgeBase.CATEGORIES:
        category = "dora_documentation"

    metadata = KnowledgeDocumentMetadata(
        title=str(payload.get("title") or Path(safe_name).stem).strip(),
        author_or_org=str(payload.get("author_or_org") or "").strip(),
        category=category,
        publication_year=pub_year,
        source_url=str(payload.get("source_url") or "").strip(),
        doi=str(payload.get("doi") or "").strip(),
        license=str(payload.get("license") or "").strip(),
        version=str(payload.get("version") or "").strip(),
        verified=bool(payload.get("verified", False)),
    )

    tmp_dir = Path(tempfile.mkdtemp(prefix="vela-dkb-"))
    tmp_path = tmp_dir / safe_name
    try:
        tmp_path.write_bytes(content_bytes)
        kb = _get_kb()
        doc = kb.import_document(tmp_path, metadata=metadata)
        return _json_safe({"document": asdict(doc)})
    except KnowledgeBaseError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    finally:
        tmp_path.unlink(missing_ok=True)
        try:
            tmp_dir.rmdir()
        except OSError:
            pass


@router.post("/dkb/documents/{document_id}/reindex")
def reindex_dkb_document(document_id: str) -> dict[str, Any]:
    kb = _get_kb()
    try:
        doc = kb.reindex_document(document_id)
        return _json_safe({"document": asdict(doc)})
    except KnowledgeBaseError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.delete("/dkb/documents/{document_id}")
def delete_dkb_document(document_id: str) -> dict[str, Any]:
    kb = _get_kb()
    deleted = kb.delete_document(document_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Dokumen DKB tidak ditemukan.")
    return {"deleted": True, "document_id": document_id}


@router.post("/dkb/search")
async def search_dkb(request: Request) -> dict[str, Any]:
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Payload JSON tidak valid.") from exc
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Payload harus berupa objek JSON.")

    query = str(payload.get("query") or "").strip()
    if not query:
        raise HTTPException(status_code=400, detail="Query pencarian DKB wajib diisi.")
    limit = max(1, min(int(payload.get("limit") or 5), 20))
    category = str(payload.get("category") or "").strip() or None

    kb = _get_kb()
    raw_results = kb.search(query, category=category, limit=limit * 3)
    diversified = RAGPipeline._diversify_results(raw_results, limit) if raw_results else ()

    return _json_safe(
        {
            "query": query,
            "total_hits": len(diversified),
            "results": [
                {
                    "source_id": f"S{idx}",
                    "document_id": item.document_id,
                    "chunk_id": item.chunk_id,
                    "title": item.title,
                    "author_or_org": item.author_or_org,
                    "category": item.category,
                    "publication_year": item.publication_year,
                    "page_or_section": item.page_or_section,
                    "relevance_score": item.relevance_score,
                    "citation": item.citation,
                    "excerpt": item.text[:900],
                }
                for idx, item in enumerate(diversified, start=1)
            ],
        }
    )


@router.post("/chat")
async def ai_rag_chat(request: Request) -> dict[str, Any]:
    """Run RAG-grounded chat via Desktop RAGPipeline (Ollama) with automatic DKB + local knowledge fallback."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Payload JSON tidak valid.") from exc
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Payload harus berupa objek JSON.")

    question = str(payload.get("question") or "").strip()
    if not question:
        raise HTTPException(status_code=400, detail="Pertanyaan tidak boleh kosong.")

    history = payload.get("history") if isinstance(payload.get("history"), list) else []
    include_kb = bool(payload.get("include_knowledge_base", True))
    allow_general = bool(payload.get("allow_general_answers", True))
    category = str(payload.get("category") or "").strip() or None
    max_sources = max(1, min(int(payload.get("max_sources") or 5), 10))
    custom_instructions = str(payload.get("custom_instructions") or "").strip()
    dataset_context = str(payload.get("dataset_context") or "").strip()
    ollama_url = str(payload.get("ollama_url") or os.getenv("OLLAMA_BASE_URL") or "http://127.0.0.1:11434").strip()
    requested_model = str(payload.get("model") or "").strip()
    mode = str(payload.get("mode") or "auto").strip().lower()

    kb = _get_kb()

    # Try full Desktop RAGPipeline via local Ollama when mode allows it
    if mode != "local_offline":
        manager = OllamaLLMManager(base_url=ollama_url, timeout=12.0)
        try:
            status = manager.get_status()
            chosen_model = requested_model
            if status.available and not chosen_model and status.models:
                chosen_model = status.models[0].name
            if status.available and chosen_model:
                merged_instructions = "\n\n".join(
                    part for part in (custom_instructions, dataset_context) if part
                )
                pipeline = RAGPipeline(
                    kb,
                    manager,
                    chat_model=chosen_model,
                    temperature=0.2,
                )
                rag_resp = pipeline.answer(
                    question,
                    category=category,
                    max_sources=max_sources,
                    conversation_history=history,
                    include_knowledge_base=include_kb,
                    allow_general_answers=allow_general,
                    custom_instructions=merged_instructions,
                )
                return _json_safe(
                    {
                        "answer": rag_resp.answer,
                        "provider": "backend_rag_ollama",
                        "model": rag_resp.model,
                        "retrieval_mode": rag_resp.retrieval_mode,
                        "grounded": rag_resp.grounded,
                        "sources": [
                            {
                                "source_id": src.source_id,
                                "document_id": src.result.document_id,
                                "title": src.result.title,
                                "category": src.result.category,
                                "citation": src.citation,
                                "excerpt": src.result.text[:500],
                            }
                            for src in rag_resp.sources
                        ],
                    }
                )
        except (LocalLLMError, ValueError):
            pass
        finally:
            manager.close()

    # Fallback: Retrieve grounded DKB chunks + Desktop local Data Science knowledge base
    retrieval_query = RAGPipeline._contextualize_retrieval_query(question, history)
    raw_hits = kb.search(retrieval_query, category=category, limit=max_sources * 3) if include_kb else ()
    diversified = RAGPipeline._diversify_results(raw_hits, max_sources) if raw_hits else ()

    sources_payload = [
        {
            "source_id": f"S{idx}",
            "document_id": item.document_id,
            "title": item.title,
            "category": item.category,
            "citation": item.citation,
            "excerpt": item.text[:500],
        }
        for idx, item in enumerate(diversified, start=1)
    ]

    local_answer = _local_knowledge_answer(question)
    parts: list[str] = []
    if local_answer:
        parts.append(local_answer)
    if sources_payload:
        evidence_lines = [
            f"- **[{s['source_id']}] {s['title']}**: {s['excerpt'][:260].strip()}…"
            for s in sources_payload[:3]
        ]
        parts.append(
            "**Bukti dari Dora Knowledge Base (DKB):**\n" + "\n".join(evidence_lines)
        )
    if not parts:
        if not allow_general:
            parts.append(RAGPipeline.NO_SOURCE_ANSWER)
        else:
            parts.append(
                "Server Ollama lokal belum aktif untuk generasi LLM bebas, dan belum ada dokumen DKB yang cocok dengan pertanyaan ini. "
                "Unggah referensi ke tab **Knowledge Base (DKB)**, jalankan Ollama lokal, atau gunakan mode Gemini/Otomatis di pengaturan Tanya VELA."
            )

    return _json_safe(
        {
            "answer": "\n\n".join(parts),
            "provider": "backend_dkb_local",
            "model": "DKB FTS5 + Pengetahuan Lokal DORA",
            "retrieval_mode": "keyword_fts5" if include_kb else "local_chat",
            "grounded": bool(sources_payload),
            "sources": sources_payload,
        }
    )


@router.get("/models")
def list_ai_models(ollama_url: str = "") -> dict[str, Any]:
    """Return Ollama connection status, available models, and registered LoRA adapters."""
    target_url = (ollama_url or os.getenv("OLLAMA_BASE_URL") or "http://127.0.0.1:11434").strip()
    manager = OllamaLLMManager(base_url=target_url, timeout=3.0)
    try:
        status = manager.get_status()
        ollama_data = {
            "available": status.available,
            "base_url": status.base_url,
            "detail": status.detail,
            "label": status.label,
            "selected_model": status.selected_model,
            "models": [asdict(m) for m in status.models],
            "running_models": list(status.running_models),
        }
    except Exception as exc:
        ollama_data = {
            "available": False,
            "base_url": target_url,
            "detail": str(exc),
            "label": "Ollama tidak terjangkau",
            "selected_model": None,
            "models": [],
            "running_models": [],
        }
    finally:
        manager.close()

    model_store = _get_model_store()
    managed = [asdict(v) for v in model_store.list_versions()]
    return _json_safe({"ollama": ollama_data, "managed_adapters": managed})


@router.get("/studio/overview")
def ai_studio_overview(ollama_url: str = "") -> dict[str, Any]:
    """Return unified DORA/VELA AI Studio status: Hardware, DKB, TDID, TDEB, and LoRA models."""
    kb = _get_kb()
    docs = kb.list_documents()
    tdid_versions = _get_tdid_store().list_versions()
    tdeb_store = _get_tdeb_store()
    tdeb_versions = tdeb_store.list_versions()
    tdeb_runs = tdeb_store.list_runs()
    managed_models = _get_model_store().list_versions()

    base_url = (ollama_url or os.getenv("OLLAMA_BASE_URL") or "http://127.0.0.1:11434").strip()
    with OllamaLLMManager(base_url=base_url, timeout=3.0) as ollama_mgr:
        hw = detect_training_hardware(ollama_manager=ollama_mgr)

    runs_with_reviews = []
    for run in tdeb_runs[:20]:
        try:
            review = tdeb_store.review_summary(run.run_id)
        except Exception:
            review = None
        runs_with_reviews.append(
            {
                "run_id": run.run_id,
                "version_id": run.version_id,
                "target_name": run.target_name,
                "model_name": run.model_name,
                "mode": run.mode,
                "status": run.status,
                "created_at": run.created_at,
                "case_count": len(run.case_results),
                "summary": run.summary,
                "review_summary": review,
            }
        )

    return _json_safe(
        {
            "hardware": asdict(hw),
            "dkb": {
                "document_count": len(docs),
                "chunk_count": sum(d.chunk_count for d in docs),
                "categories": sorted(DoraKnowledgeBase.CATEGORIES),
            },
            "tdid": {
                "version_count": len(tdid_versions),
                "versions": [asdict(v) for v in tdid_versions[:20]],
            },
            "tdeb": {
                "version_count": len(tdeb_versions),
                "versions": [asdict(v) for v in tdeb_versions[:20]],
                "runs": runs_with_reviews,
            },
            "models": {
                "adapter_count": len(managed_models),
                "adapters": [asdict(m) for m in managed_models[:20]],
            },
            "default_fine_tuning_config": asdict(
                FineTuningConfig(
                    base_model_path="",
                    dataset_version_id="",
                    output_dir=str(_ai_root_dir() / "finetune_outputs"),
                )
            ),
        }
    )


@router.post("/tdid/validate")
async def validate_tdid_records(request: Request) -> dict[str, Any]:
    """Validate TDID instruction dataset JSONL or record list for LoRA fine-tuning."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Payload JSON tidak valid.") from exc
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Payload harus berupa objek JSON.")

    records: list[dict[str, Any]] = []
    if isinstance(payload.get("records"), list):
        records = [r for r in payload["records"] if isinstance(r, dict)]
    elif isinstance(payload.get("jsonl_text"), str):
        for idx, line in enumerate(payload["jsonl_text"].splitlines(), start=1):
            if not line.strip():
                continue
            try:
                parsed = json.loads(line)
                if not isinstance(parsed, dict):
                    raise ValueError("Setiap baris JSONL harus berupa objek.")
                records.append(parsed)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=f"Baris JSONL #{idx} tidak valid: {exc}") from exc
    else:
        raise HTTPException(status_code=400, detail="Kirim `records` (array) atau `jsonl_text` (string).")

    builder = TDIDDatasetBuilder(records)
    issues = builder.validate()
    return _json_safe(
        {
            "total_records": len(builder.records),
            "valid": len(issues) == 0 and len(builder.records) > 0,
            "issue_count": len(issues),
            "issues": [asdict(i) for i in issues[:50]],
            "category_counts": builder.category_counts(),
            "difficulty_counts": builder.difficulty_counts(),
            "verification_counts": builder.verification_counts(),
            "duplicate_groups": len(builder.duplicate_groups()),
        }
    )


@router.post("/benchmark/versions")
async def create_benchmark_version(request: Request) -> dict[str, Any]:
    """Validate and store a new TDEB evaluation benchmark dataset version."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Payload JSON tidak valid.") from exc
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Payload harus berupa objek JSON.")

    name = str(payload.get("name") or "").strip()
    cases = payload.get("cases")
    if not name or not isinstance(cases, list) or not cases:
        raise HTTPException(status_code=400, detail="Nama benchmark dan minimal 1 kasus evaluasi wajib diisi.")

    try:
        normalized_cases = []
        for idx, raw_case in enumerate(cases, start=1):
            if not isinstance(raw_case, dict):
                continue
            item = dict(raw_case)
            if "prompt" not in item and "question" in item:
                item["prompt"] = item.pop("question")
            if "required_terms" not in item and "expected_points" in item:
                item["required_terms"] = item.pop("expected_points")
            item.setdefault("case_id", f"case-{idx:03d}")
            item.setdefault("category", "data_science")
            normalized_cases.append(item)
        builder = TDEBBenchmarkBuilder(normalized_cases)
        issues = builder.validate()
        if issues:
            return _json_safe(
                {
                    "saved": False,
                    "issues": [asdict(i) for i in issues[:30]],
                }
            )
        version = _get_tdeb_store().save_version(name, builder)
        return _json_safe({"saved": True, "version": asdict(version)})
    except (BenchmarkError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/benchmark/runs/{run_id}/review")
async def submit_benchmark_review(run_id: str, request: Request) -> dict[str, Any]:
    """Submit a human review score for a TDEB benchmark case and return updated review_summary."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Payload JSON tidak valid.") from exc
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Payload harus berupa objek JSON.")

    case_id = str(payload.get("case_id") or "").strip()
    scores = payload.get("scores")
    if not case_id or not isinstance(scores, dict):
        raise HTTPException(status_code=400, detail="`case_id` dan `scores` wajib diisi.")

    store = _get_tdeb_store()
    try:
        store.review_case(
            run_id,
            case_id,
            scores=scores,
            hallucination_observed=bool(payload.get("hallucination_observed", False)),
            notes=str(payload.get("notes") or ""),
        )
        summary = store.review_summary(run_id)
        return _json_safe({"saved": True, "review_summary": summary})
    except (BenchmarkError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/finetune/validate")
async def validate_finetune_config(request: Request) -> dict[str, Any]:
    """Validate a LoRA/QLoRA fine-tuning configuration and report hardware preflight."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Payload JSON tidak valid.") from exc
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Payload harus berupa objek JSON.")

    target_modules_raw = payload.get("target_modules")
    if isinstance(target_modules_raw, str):
        target_modules = tuple(x.strip() for x in target_modules_raw.split(",") if x.strip())
    elif isinstance(target_modules_raw, list):
        target_modules = tuple(str(x).strip() for x in target_modules_raw if str(x).strip())
    else:
        target_modules = ("q_proj", "k_proj", "v_proj", "o_proj")

    quant_raw = str(payload.get("quantization") or payload.get("method") or "none").strip().lower()
    if quant_raw == "qlora":
        quant_value = "4bit"
    elif quant_raw == "lora":
        quant_value = "none"
    else:
        quant_value = quant_raw

    cfg = FineTuningConfig(
        base_model_path=str(payload.get("base_model_path") or payload.get("base_model") or ""),
        dataset_version_id=str(payload.get("dataset_version_id") or ""),
        output_dir=str(payload.get("output_dir") or (_ai_root_dir() / "finetune_outputs")),
        epochs=float(payload.get("epochs", 1.0)),
        learning_rate=float(payload.get("learning_rate", 2e-4)),
        per_device_batch_size=int(payload.get("per_device_batch_size", 1)),
        gradient_accumulation_steps=int(payload.get("gradient_accumulation_steps", 8)),
        max_sequence_length=int(payload.get("max_sequence_length", 1024)),
        lora_rank=int(payload.get("lora_rank", payload.get("lora_r", 8))),
        lora_alpha=int(payload.get("lora_alpha", 16)),
        lora_dropout=float(payload.get("lora_dropout", 0.05)),
        quantization=quant_value,
        target_modules=target_modules,
    )
    issues = list(cfg.validate())
    hw = detect_training_hardware()
    if not hw.torch_available:
        issues.append("PyTorch belum terpasang pada server backend untuk training LoRA/QLoRA.")
    return _json_safe(
        {
            "valid": len(issues) == 0,
            "issues": issues,
            "hardware": asdict(hw),
        }
    )
