"""Router wrapper for Node Editor graph registry, plugins, validation, execution, and multi-format export."""

from __future__ import annotations

import json
import math
import tempfile
import zipfile
from dataclasses import asdict
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Request
from starlette.responses import Response

from app.analyzer import DatasetLoader
from app.ml.graph.engine import GraphEngine, GraphError
from app.ml.graph.exporter import (
    export_jupyter_notebook,
    export_model_pkl,
    export_project_zip,
    export_python_script,
    export_runs_csv,
)
from app.ml.graph.node_registry import get_node_registry
from app.ml.graph.plugins import list_plugins

router = APIRouter(prefix="/api/graph", tags=["graph"])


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


def _infer_param_schema(parameters: dict[str, Any]) -> dict[str, dict[str, Any]]:
    schema: dict[str, dict[str, Any]] = {}
    for key, val in parameters.items():
        if isinstance(val, bool):
            ptype = "bool"
        elif isinstance(val, int):
            ptype = "int"
        elif isinstance(val, float):
            ptype = "float"
        else:
            ptype = "str"
        schema[key] = {"name": key, "type": ptype, "default": val, "options": []}
    return schema


@router.get("/plugins")
def list_graph_plugins() -> dict[str, Any]:
    """Return external ML plugins (XGBoost, LightGBM, imbalanced-learn) and their installation status."""
    plugins_out = []
    for plugin in list_plugins():
        installed = plugin.is_installed()
        plugins_out.append(
            {
                "name": plugin.name,
                "package": plugin.package,
                "min_version": plugin.min_version,
                "import_name": plugin.import_name,
                "description": plugin.description,
                "installed": installed,
                "version": plugin.get_version() if installed else None,
                "estimators": [asdict(est) for est in plugin.estimators],
            }
        )
    return _json_safe({"plugins": plugins_out})


@router.get("/nodes")
def list_graph_nodes() -> dict[str, Any]:
    """Return built-in pipeline nodes, curated scikit-learn nodes, and installed plugin nodes."""
    engine = GraphEngine()
    registry = get_node_registry()
    installed_plugin_ids = {
        est.id
        for plugin in list_plugins()
        if plugin.is_installed()
        for est in plugin.estimators
    }

    builtins: list[dict[str, Any]] = []
    models: list[dict[str, Any]] = []
    plugin_nodes: list[dict[str, Any]] = []

    for spec_id, spec in engine.specs.items():
        reg_entry = registry.get(spec_id)
        if reg_entry and reg_entry.is_plugin and spec_id not in installed_plugin_ids:
            continue

        item = {
            "id": spec.id,
            "name": spec.name,
            "category": spec.category,
            "task_types": spec.task_types,
            "inputs": [{"name": p.name, "type": p.type, "multiple": p.multiple} for p in spec.inputs],
            "outputs": [{"name": p.name, "type": p.type, "multiple": p.multiple} for p in spec.outputs],
            "default_params": _json_safe(reg_entry.default_params if reg_entry else spec.parameters),
            "params": _json_safe(reg_entry.params if reg_entry else _infer_param_schema(spec.parameters)),
            "description": (reg_entry.description if reg_entry else "") or f"Node {spec.category}: {spec.name}",
            "is_plugin": bool(reg_entry and reg_entry.is_plugin),
        }

        if reg_entry and reg_entry.is_plugin:
            plugin_nodes.append(item)
        elif spec_id.startswith("sklearn:"):
            models.append(item)
        else:
            builtins.append(item)

    return {"nodes": builtins + plugin_nodes + models[:45]}


def _build_engine_from_payload(payload: dict[str, Any]) -> tuple[GraphEngine, list[dict[str, Any]]]:
    engine = GraphEngine()
    node_errors: list[dict[str, str]] = []

    raw_nodes = payload.get("nodes") or []
    raw_connections = payload.get("connections") or []

    for node in raw_nodes:
        nid = str(node.get("id") or "")
        spec_id = str(node.get("spec_id") or "")
        params = node.get("parameters") or {}
        pos = tuple(node.get("position") or (0, 0))
        try:
            engine.add_node(spec_id, nid, params, pos)
        except GraphError as exc:
            node_errors.append({"node_id": nid, "message": str(exc)})

    for edge in raw_connections:
        if not isinstance(edge, (list, tuple)) or len(edge) != 4:
            node_errors.append({"node_id": "", "message": "Format koneksi edge tidak valid."})
            continue
        source, output_port, target, input_port = [str(x) for x in edge]
        try:
            engine.connect(source, output_port, target, input_port)
        except GraphError as exc:
            node_errors.append({"node_id": target, "message": str(exc)})

    return engine, node_errors


def _extract_trained_model(results: dict[str, dict[str, Any]]) -> Any | None:
    for outputs in results.values():
        if not isinstance(outputs, dict):
            continue
        for key in ("model", "estimator", "pipeline", "trained_model"):
            if key in outputs and outputs[key] is not None:
                return outputs[key]
    return None


@router.post("/validate")
async def validate_graph(request: Request) -> dict[str, Any]:
    """Validate node connections, cycles, and potential data leakage."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Body graph tidak valid.") from exc

    engine, build_errors = _build_engine_from_payload(payload if isinstance(payload, dict) else {})
    validation = engine.validate_graph()

    errors = [item["message"] for item in build_errors] + list(validation.get("errors") or [])
    node_errors = list(build_errors)
    for leak in validation.get("leakages") or []:
        if leak.get("node_id"):
            node_errors.append({"node_id": leak["node_id"], "message": leak["message"]})

    order: list[str] = []
    if not errors:
        try:
            order = engine.topological_order()
        except GraphError:
            pass

    return _json_safe(
        {
            "valid": len(errors) == 0,
            "errors": errors,
            "warnings": validation.get("warnings") or [],
            "leakages": validation.get("leakages") or [],
            "node_errors": node_errors,
            "order": order,
        }
    )


@router.post("/export")
async def export_graph(
    request: Request,
    format: str = "py",
    target: str = "target",
    task: str = "classification",
    dataset_name: str = "dataset.csv",
) -> dict[str, Any]:
    """Export a validated graph definition to Python script or Jupyter notebook."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Body graph tidak valid.") from exc

    graph_dict = payload if isinstance(payload, dict) else {}
    if format == "ipynb":
        notebook = export_jupyter_notebook(
            graph_dict,
            target_column=target or "target",
            task=task or "classification",
            dataset_name=dataset_name or "dataset.csv",
        )
        return _json_safe({"format": "ipynb", "notebook": notebook})

    code = export_python_script(
        graph_dict,
        target_column=target or "target",
        task=task or "classification",
    )
    return _json_safe({"format": "py", "code": code})


def _normalize_runs_for_export(runs: list[Any]) -> list[dict[str, Any]]:
    """Normalize both Desktop-style and Web-style run dicts into export_runs_csv schema."""
    known_meta = {
        "id",
        "run_id",
        "graph_version_id",
        "status",
        "dataset_hash",
        "duration_ms",
        "random_state",
        "created_at",
        "ran_at",
        "notes",
        "metrics",
        "node_count",
    }
    normalized: list[dict[str, Any]] = []
    for idx, raw in enumerate(runs, start=1):
        if not isinstance(raw, dict):
            continue
        metrics = dict(raw.get("metrics")) if isinstance(raw.get("metrics"), dict) else {}
        for k, v in raw.items():
            if k not in known_meta and isinstance(v, (int, float, str, bool)):
                metrics.setdefault(k, v)
        normalized.append(
            {
                "id": raw.get("id") or raw.get("run_id") or f"run-{idx}",
                "graph_version_id": raw.get("graph_version_id") or "web",
                "status": raw.get("status") or "completed",
                "dataset_hash": raw.get("dataset_hash") or "",
                "duration_ms": raw.get("duration_ms") or 0,
                "random_state": raw.get("random_state") if raw.get("random_state") is not None else 42,
                "created_at": raw.get("created_at") or raw.get("ran_at") or "",
                "notes": raw.get("notes") or "",
                "metrics": metrics,
            }
        )
    return normalized


@router.post("/export-artifact")
async def export_graph_artifact(request: Request) -> Response:
    """Multi-format Desktop parity exporter: .py, .ipynb, .csv, .pkl (trained model), and .zip project bundle."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Body permintaan ekspor tidak valid.") from exc
    if not isinstance(payload, dict):
        raise HTTPException(status_code=400, detail="Payload harus berupa objek JSON.")

    fmt = str(payload.get("format") or "zip").strip().lower()
    graph_dict = payload.get("graph") if isinstance(payload.get("graph"), dict) else {}
    target = str(payload.get("target") or "target").strip() or "target"
    task = str(payload.get("task") or "classification").strip() or "classification"
    dataset_name = str(payload.get("dataset_name") or "dataset.csv").strip() or "dataset.csv"
    csv_text = payload.get("csv_text") if isinstance(payload.get("csv_text"), str) else None
    raw_runs = payload.get("runs") if isinstance(payload.get("runs"), list) else []
    runs = _normalize_runs_for_export(raw_runs)
    project_name = str(payload.get("project_name") or "VELA ML Experiment").strip()

    if fmt == "py":
        code = export_python_script(graph_dict, target_column=target, task=task)
        return Response(
            content=code.encode("utf-8"),
            media_type="text/x-python; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="vela_pipeline.py"'},
        )

    if fmt == "ipynb":
        nb = export_jupyter_notebook(graph_dict, target_column=target, task=task, dataset_name=dataset_name)
        return Response(
            content=json.dumps(nb, indent=2).encode("utf-8"),
            media_type="application/x-ipynb+json",
            headers={"Content-Disposition": 'attachment; filename="vela_pipeline.ipynb"'},
        )

    if fmt == "csv":
        runs_df = export_runs_csv(runs)
        if runs_df.empty and csv_text:
            return Response(
                content=csv_text.encode("utf-8"),
                media_type="text/csv; charset=utf-8",
                headers={"Content-Disposition": f'attachment; filename="{Path(dataset_name).name}"'},
            )
        return Response(
            content=runs_df.to_csv(index=False).encode("utf-8"),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": 'attachment; filename="vela_runs_summary.csv"'},
        )

    tmp_dir = Path(tempfile.mkdtemp(prefix="vela-export-"))
    try:
        df = None
        trained_model = None
        if csv_text and csv_text.strip():
            csv_path = tmp_dir / "dataset.csv"
            csv_path.write_text(csv_text, encoding="utf-8")
            df = DatasetLoader().load(str(csv_path))

        if fmt in {"pkl", "zip"} and df is not None and graph_dict.get("nodes"):
            engine, build_errors = _build_engine_from_payload(graph_dict)
            if not build_errors:
                try:
                    results = engine.run(dataframe=df)
                    trained_model = _extract_trained_model(results)
                except GraphError:
                    if fmt == "pkl":
                        raise

        if fmt == "pkl":
            if trained_model is None:
                raise HTTPException(
                    status_code=400,
                    detail="Ekspor .pkl memerlukan dataset CSV dan node model yang valid untuk dilatih.",
                )
            pkl_path = tmp_dir / "vela_model.pkl"
            export_model_pkl(trained_model, pkl_path)
            return Response(
                content=pkl_path.read_bytes(),
                media_type="application/octet-stream",
                headers={"Content-Disposition": 'attachment; filename="vela_model.pkl"'},
            )

        if fmt == "zip":
            zip_path = tmp_dir / "vela_project_bundle.zip"
            export_project_zip(
                project_dict={
                    "name": project_name,
                    "dataset_name": dataset_name,
                    "target_column": target,
                    "task": task,
                },
                graph_dict=graph_dict,
                runs=runs,
                output_zip_path=zip_path,
                dataset_df=df,
                target_column=target,
                task=task,
            )
            if trained_model is not None:
                pkl_path = tmp_dir / "model.pkl"
                export_model_pkl(trained_model, pkl_path)
                with zipfile.ZipFile(zip_path, "a", zipfile.ZIP_DEFLATED) as zf:
                    zf.write(pkl_path, arcname="model.pkl")

            return Response(
                content=zip_path.read_bytes(),
                media_type="application/zip",
                headers={"Content-Disposition": 'attachment; filename="vela_project_bundle.zip"'},
            )

        raise HTTPException(
            status_code=400,
            detail=f"Format ekspor '{fmt}' tidak didukung. Gunakan: py, ipynb, csv, pkl, atau zip.",
        )
    except HTTPException:
        raise
    except GraphError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Gagal mengekspor artefak: {exc}") from exc
    finally:
        import shutil

        shutil.rmtree(tmp_dir, ignore_errors=True)


@router.post("/run")
async def run_graph_pipeline(request: Request) -> dict[str, Any]:
    """Execute a graph pipeline against uploaded CSV text and return node summaries."""
    try:
        payload = await request.json()
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Body permintaan tidak valid.") from exc

    csv_text = payload.get("csv_text") if isinstance(payload, dict) else None
    graph_dict = payload.get("graph") if isinstance(payload, dict) else None
    if not isinstance(csv_text, str) or not csv_text.strip():
        raise HTTPException(status_code=400, detail="Data CSV diperlukan untuk menjalankan pipeline.")
    if not isinstance(graph_dict, dict):
        raise HTTPException(status_code=400, detail="Struktur graph tidak valid.")

    with tempfile.NamedTemporaryFile(prefix="dora-grun-", suffix=".csv", delete=False, mode="w", encoding="utf-8") as tmp:
        tmp.write(csv_text)
        tmp_path = Path(tmp.name)

    try:
        df = DatasetLoader().load(str(tmp_path))
        engine, build_errors = _build_engine_from_payload(graph_dict)
        if build_errors:
            raise HTTPException(status_code=400, detail=build_errors[0]["message"])

        results = engine.run(dataframe=df)
        node_summaries: list[dict[str, Any]] = []
        for node_id, outputs in results.items():
            node = engine.nodes[node_id]
            spec = engine.specs[node.spec_id]
            summary: dict[str, Any] = {
                "node_id": node_id,
                "name": spec.name,
                "category": spec.category,
                "status": node.status,
            }
            if "metrics" in outputs:
                summary["metrics"] = outputs["metrics"]
            if "table" in outputs and hasattr(outputs["table"], "shape"):
                tbl = outputs["table"]
                summary["shape"] = [int(tbl.shape[0]), int(tbl.shape[1])]
                if spec.id == "compare":
                    summary["table_rows"] = json.loads(tbl.head(20).to_json(orient="records"))
            node_summaries.append(summary)

        return _json_safe({
            "status": "SUCCESS",
            "warnings": getattr(engine, "last_warnings", []),
            "nodes": node_summaries,
            "has_trained_model": _extract_trained_model(results) is not None,
        })
    except GraphError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Gagal menjalankan pipeline: {exc}") from exc
    finally:
        tmp_path.unlink(missing_ok=True)
