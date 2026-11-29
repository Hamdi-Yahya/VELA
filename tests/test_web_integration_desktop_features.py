"""End-to-end FastAPI integration tests for all Desktop features integrated into VELA Web."""

from __future__ import annotations

import base64
import io
import json
import zipfile

import pytest
from fastapi.testclient import TestClient

from backend.web_api import app


@pytest.fixture()
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("VELA_DATA_DIR", str(tmp_path))
    return TestClient(app)


def _sample_csv() -> str:
    rows = ["f1,f2,target"]
    for i in range(24):
        if i % 2 == 0:
            rows.append(f"{10 + (i % 5)},{2 + (i % 3)},0")
        else:
            rows.append(f"{80 + (i % 5)},{40 + (i % 3)},1")
    return "\n".join(rows) + "\n"


def _sample_graph_payload() -> dict:
    return {
        "nodes": [
            {
                "id": "n1",
                "spec_id": "load_dataset",
                "position": [0, 0],
                "parameters": {},
            },
            {
                "id": "n2",
                "spec_id": "split",
                "position": [220, 0],
                "parameters": {"target": "target", "test_size": 0.25, "random_state": 42},
            },
            {
                "id": "n4",
                "spec_id": "model:random_forest_classifier",
                "position": [440, 140],
                "parameters": {"n_estimators": 10, "random_state": 42},
            },
            {
                "id": "n5",
                "spec_id": "train",
                "position": [660, 0],
                "parameters": {"target": "target", "task": "classification"},
            },
            {
                "id": "n6",
                "spec_id": "evaluate",
                "position": [880, 0],
                "parameters": {"target": "target"},
            },
        ],
        "connections": [
            ["n1", "table", "n2", "table"],
            ["n2", "train", "n5", "train"],
            ["n4", "estimator", "n5", "estimator"],
            ["n5", "model", "n6", "model"],
            ["n2", "test", "n6", "test"],
        ],
    }


def _make_png_base64(rgb: tuple[int, int, int]) -> str:
    from PIL import Image

    img = Image.new("RGB", (24, 24), color=rgb)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{b64}"


def test_ai_dkb_rag_studio_tdid_tdeb_and_finetune(client: TestClient):
    # 1. DKB list initially empty
    res = client.get("/api/ai/dkb")
    assert res.status_code == 200
    assert res.json()["total_documents"] == 0

    # 2. Upload a text document to DKB
    upload = client.post(
        "/api/ai/dkb/documents",
        json={
            "filename": "panduan_leakage.md",
            "title": "Panduan Pencegahan Data Leakage VELA",
            "author_or_org": "Tim Riset VELA",
            "category": "machine_learning",
            "publication_year": 2026,
            "content_text": (
                "Data leakage terjadi ketika statistik preprocessing seperti StandardScaler "
                "dihitung dari seluruh dataset sebelum train-test split. Pisahkan data lebih dulu "
                "lalu fit scaler hanya pada fold latih."
            ),
            "verified": True,
        },
    )
    assert upload.status_code == 200
    doc = upload.json()["document"]
    doc_id = doc["document_id"]
    assert doc["status"].upper() == "INDEXED"
    assert doc["chunk_count"] >= 1

    # 3. Search DKB FTS5
    search = client.post(
        "/api/ai/dkb/search",
        json={"query": "StandardScaler data leakage", "limit": 3},
    )
    assert search.status_code == 200
    hits = search.json()["results"]
    assert len(hits) >= 1
    assert hits[0]["source_id"] in {"S1", "[S1]"}

    # 4. Reindex document
    reindex = client.post(f"/api/ai/dkb/documents/{doc_id}/reindex")
    assert reindex.status_code == 200
    assert reindex.json()["document"]["status"].upper() == "INDEXED"

    # 5. Chat via Backend RAG offline mode (grounded in DKB)
    chat = client.post(
        "/api/ai/chat",
        json={
            "question": "Bagaimana mencegah data leakage pada StandardScaler?",
            "history": [],
            "mode": "local_offline",
            "include_knowledge_base": True,
        },
    )
    assert chat.status_code == 200
    chat_body = chat.json()
    assert chat_body["grounded"] is True
    assert "[S1]" in chat_body["answer"]
    assert len(chat_body["sources"]) >= 1

    # 6. Studio overview, models, TDID validate, TDEB create, Fine-tune validate
    overview = client.get("/api/ai/studio/overview")
    assert overview.status_code == 200
    ov_json = overview.json()
    assert ov_json["dkb"]["document_count"] == 1
    assert "hardware" in ov_json

    models = client.get("/api/ai/models")
    assert models.status_code == 200
    assert "ollama" in models.json()

    tdid_line = json.dumps(
        {
            "id": "tdid-001",
            "category": "data_science",
            "difficulty": "basic",
            "instruction": "Apa beda mean dan median?",
            "response": "Mean adalah rata-rata, median adalah nilai tengah yang lebih tahan outlier.",
            "verified": True,
        }
    )
    tdid = client.post("/api/ai/tdid/validate", json={"jsonl_text": tdid_line})
    assert tdid.status_code == 200
    assert tdid.json()["total_records"] == 1

    bench = client.post(
        "/api/ai/benchmark/versions",
        json={
            "name": "TDEB Test v1",
            "cases": [
                {
                    "case_id": "case-1",
                    "category": "data_science",
                    "question": "Apa itu korelasi?",
                    "expected_points": ["keterkaitan statistik"],
                }
            ],
        },
    )
    assert bench.status_code == 200
    assert bench.json()["saved"] is True

    ft = client.post(
        "/api/ai/finetune/validate",
        json={"base_model": "Qwen/Qwen2.5-3B-Instruct", "method": "qlora", "lora_r": 16, "epochs": 2},
    )
    assert ft.status_code == 200
    assert "valid" in ft.json()

    # 7. Delete DKB document
    deleted = client.delete(f"/api/ai/dkb/documents/{doc_id}")
    assert deleted.status_code == 200
    assert deleted.json()["deleted"] is True


def test_vision_classifier_status_and_baseline_classify(client: TestClient):
    status = client.get("/api/vision/classifier-status")
    assert status.status_code == 200
    s_body = status.json()
    assert "model_name" in s_body
    assert "opencv_available" in s_body

    files = []
    for i in range(6):
        files.append(
            {
                "path": f"merah/img_r_{i}.png",
                "data_base64": _make_png_base64((220 + i, 20, 20)),
            }
        )
        files.append(
            {
                "path": f"biru/img_b_{i}.png",
                "data_base64": _make_png_base64((20, 30, 220 + i)),
            }
        )

    res = client.post(
        "/api/vision/classify",
        json={"auto_download": False, "files": files},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["classified_count"] == 12
    assert body["custom_ml"]["status"] in {"evaluated", "ok"}
    assert body["custom_ml"]["accuracy"] >= 0.8
    assert len(body["sample_predictions"]) >= 2


def test_graph_plugins_and_multiformat_export(client: TestClient):
    plugins = client.get("/api/graph/plugins")
    assert plugins.status_code == 200
    p_names = {p["name"].lower() for p in plugins.json()["plugins"]}
    assert {"xgboost", "lightgbm", "imbalanced-learn"}.issubset(p_names)

    graph = _sample_graph_payload()
    csv_text = _sample_csv()

    # .py
    res_py = client.post(
        "/api/graph/export-artifact",
        json={"format": "py", "graph": graph, "target": "target", "task": "classification"},
    )
    assert res_py.status_code == 200
    assert "import pandas" in res_py.text or "sklearn" in res_py.text

    # .ipynb
    res_nb = client.post(
        "/api/graph/export-artifact",
        json={"format": "ipynb", "graph": graph, "target": "target", "task": "classification"},
    )
    assert res_nb.status_code == 200
    nb_json = json.loads(res_nb.text)
    assert "cells" in nb_json

    # .csv
    res_csv = client.post(
        "/api/graph/export-artifact",
        json={
            "format": "csv",
            "graph": graph,
            "runs": [{"run_id": "r1", "accuracy": 0.92, "f1": 0.91}],
        },
    )
    assert res_csv.status_code == 200
    assert "accuracy" in res_csv.text

    # .pkl
    res_pkl = client.post(
        "/api/graph/export-artifact",
        json={
            "format": "pkl",
            "graph": graph,
            "target": "target",
            "task": "classification",
            "csv_text": csv_text,
        },
    )
    assert res_pkl.status_code == 200
    assert len(res_pkl.content) > 50

    # .zip bundle
    res_zip = client.post(
        "/api/graph/export-artifact",
        json={
            "format": "zip",
            "graph": graph,
            "target": "target",
            "task": "classification",
            "csv_text": csv_text,
            "runs": [{"run_id": "r1", "accuracy": 0.95}],
            "project_name": "VELA Parity Bundle",
        },
    )
    assert res_zip.status_code == 200
    with zipfile.ZipFile(io.BytesIO(res_zip.content), "r") as zf:
        names = set(zf.namelist())
        assert "pipeline.py" in names
        assert "notebook.ipynb" in names
        assert "project.json" in names
        assert "graph.json" in names
        assert "model.pkl" in names


def test_server_report_generator(client: TestClient):
    payload = {
        "dataset_name": "uji_klinis.csv",
        "analysis_data": {
            "profile": {"rows": 120, "columns": 6, "missing_values": 2, "duplicate_rows": 0},
            "statistics": [{"column": "usia", "dtype": "int64", "mean": 42.5, "median": 41.0}],
        },
        "ai_synthesis": "Dataset memiliki struktur lengkap untuk pemodelan klasifikasi.",
    }
    res = client.post("/api/reports/generate", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert body["size_bytes"] > 200
    assert "<html" in body["html"].lower()

    res_dl = client.post("/api/reports/generate?download=true", json=payload)
    assert res_dl.status_code == 200
    assert "attachment" in res_dl.headers.get("content-disposition", "").lower()


def test_server_projects_and_dataset_version_manager(client: TestClient):
    csv_v0 = "id,nilai\n1,10\n2,20\n3,30\n"
    csv_v1 = "id,nilai\n1,10\n2,25\n"

    # Create project + initial v0
    created = client.post(
        "/api/projects",
        json={"name": "Studi Eksperimen A", "dataset_name": "data.csv", "csv_text": csv_v0},
    )
    assert created.status_code == 200
    proj_id = created.json()["project"]["id"]
    assert created.json()["initial_version"]["version"] == 0
    assert created.json()["initial_version"]["row_count"] == 3

    # Save v1
    saved = client.post(
        f"/api/projects/{proj_id}/versions",
        json={"csv_text": csv_v1, "label": "Hapus baris ekstrem", "operation": "filter"},
    )
    assert saved.status_code == 200
    assert saved.json()["version"]["version"] == 1
    assert saved.json()["version"]["row_count"] == 2

    # List versions
    listed = client.get(f"/api/projects/{proj_id}/versions")
    assert listed.status_code == 200
    assert len(listed.json()["versions"]) == 2
    assert listed.json()["current_version"]["version"] == 1

    # Rollback to v0
    rolled = client.post(f"/api/projects/{proj_id}/versions/0/rollback")
    assert rolled.status_code == 200
    assert rolled.json()["row_count"] == 3
    assert "3,30" in rolled.json()["csv_text"]

    # Download v0 CSV
    dl = client.get(f"/api/projects/{proj_id}/versions/0/download")
    assert dl.status_code == 200
    assert "id,nilai" in dl.text

    # Delete project
    deleted = client.delete(f"/api/projects/{proj_id}")
    assert deleted.status_code == 200
    assert deleted.json()["deleted"] is True
