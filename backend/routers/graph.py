"""Router wrapper for Node Editor graph registry, validation, and export."""

from __future__ import annotations

import json
import math
import tempfile
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Request

from app.analyzer import DatasetLoader
from app.ml.graph.engine import GraphEngine, GraphError
from app.ml.graph.exporter import export_jupyter_notebook, export_python_script
from app.ml.graph.node_registry import get_node_registry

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


@router.get("/nodes")
def list_graph_nodes() -> dict[str, Any]:
    """Return built-in pipeline nodes and curated scikit-learn nodes for the web palette."""
    engine = GraphEngine()
    registry = get_node_registry()

    builtins: list[dict[str, Any]] = []
    models: list[dict[str, Any]] = []

    for spec_id, spec in engine.specs.items():
        reg_entry = registry.get(spec_id)
        if reg_entry and reg_entry.is_plugin:
            # Skip optional desktop-only plugins unless installed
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
        }

        if spec_id.startswith("sklearn:"):
            models.append(item)
        else:
            builtins.append(item)

    # Keep all core pipeline nodes + top curated sklearn nodes so the palette stays crisp
    return {"nodes": builtins + models[:45]}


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
        })
    except GraphError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Gagal menjalankan pipeline: {exc}") from exc
    finally:
        tmp_path.unlink(missing_ok=True)

