/* eslint-disable no-restricted-globals */

type PyodideInterface = {
  runPythonAsync: (code: string) => Promise<unknown>;
  loadPackage: (packages: string[]) => Promise<void>;
  FS: {
    mkdirTree: (path: string) => void;
    writeFile: (path: string, data: Uint8Array) => void;
  };
  globals: {
    get: (name: string) => unknown;
    set: (name: string, val: unknown) => void;
  };
};

let pyodide: PyodideInterface | null = null;
let micropipReady = false;

async function ensureRuntime(): Promise<PyodideInterface> {
  if (pyodide) return pyodide;

  self.postMessage({
    type: "status",
    stage: "loading",
    message: "Mengunduh runtime Python (Pyodide)…",
  });
  const pyodideUrl =
    "https://cdn.jsdelivr.net/pyodide/v0.27.4/full/pyodide.mjs";
  const mod = (await import(/* @vite-ignore */ pyodideUrl)) as {
    loadPyodide: (opts: { indexURL: string }) => Promise<PyodideInterface>;
  };

  pyodide = await mod.loadPyodide({
    indexURL: "https://cdn.jsdelivr.net/pyodide/v0.27.4/full/",
  });

  self.postMessage({
    type: "status",
    stage: "packages",
    message: "Memuat paket numpy, pandas, scikit-learn, dan matplotlib…",
  });
  await pyodide.loadPackage(["numpy", "pandas", "scikit-learn", "matplotlib"]);
  pyodide.FS.mkdirTree("/workspace");

  await pyodide.runPythonAsync(`
import io, sys, base64, ast, traceback, types, json
import matplotlib
matplotlib.use("AGG")
import matplotlib.pyplot as plt
import pandas as pd
import numpy as np

_VELA_IGNORED_VARS = {
    "io", "sys", "base64", "ast", "traceback", "types", "json",
    "matplotlib", "plt", "pd", "np", "In", "Out", "get_ipython",
}

def _vela_inspect_vars():
    items = []
    for k, v in list(globals().items()):
        if k.startswith("_") or k in _VELA_IGNORED_VARS:
            continue
        if isinstance(v, (types.ModuleType, types.FunctionType, types.BuiltinFunctionType, type)):
            continue
        tname = type(v).__name__
        is_df = isinstance(v, pd.DataFrame)
        rows = None
        cols = None
        summary = ""
        try:
            if is_df:
                rows, cols = int(v.shape[0]), int(v.shape[1])
                col_preview = ", ".join(str(c) for c in list(v.columns)[:4])
                if len(v.columns) > 4:
                    col_preview += ", …"
                summary = f"{rows} baris × {cols} kolom ({col_preview})"
            elif isinstance(v, pd.Series):
                summary = f"Series ({len(v)} item, dtype={v.dtype})"
            elif isinstance(v, np.ndarray):
                summary = f"ndarray shape={v.shape}, dtype={v.dtype}"
            elif isinstance(v, (list, tuple, set, dict)):
                summary = f"{tname} ({len(v)} item)"
            else:
                r = repr(v)
                summary = r if len(r) <= 90 else r[:87] + "…"
        except Exception:
            summary = tname
        items.append({
            "name": k,
            "type": tname,
            "summary": summary,
            "isDataFrame": is_df,
            "rows": rows,
            "cols": cols,
        })
    items.sort(key=lambda x: (0 if x["isDataFrame"] else 1, x["name"].lower()))
    return json.dumps(items)

def _vela_export_df_csv(var_name: str):
    v = globals().get(var_name)
    if not isinstance(v, pd.DataFrame):
        raise ValueError(f"Variabel '{var_name}' bukan pandas DataFrame.")
    return v.to_csv(index=False)

def _dora_exec(code: str):
    stdout_buf = io.StringIO()
    stderr_buf = io.StringIO()
    old_out, old_err = sys.stdout, sys.stderr
    sys.stdout, sys.stderr = stdout_buf, stderr_buf
    html_out = None
    images = []
    error_text = None
    try:
        plt.close("all")
        tree = ast.parse(code, mode="exec")
        last_expr = None
        if tree.body and isinstance(tree.body[-1], ast.Expr):
            last_expr = ast.Expression(tree.body.pop().value)
        exec(compile(tree, "<cell>", "exec"), globals())
        if last_expr is not None:
            val = eval(compile(last_expr, "<cell>", "eval"), globals())
            if val is not None:
                if isinstance(val, pd.DataFrame):
                    html_out = val.head(30).to_html(border=0, classes="dora-df-table")
                else:
                    print(repr(val))
        for fig_num in plt.get_fignums():
            fig = plt.figure(fig_num)
            buf = io.BytesIO()
            fig.savefig(buf, format="png", dpi=130, bbox_inches="tight")
            buf.seek(0)
            images.append(base64.b64encode(buf.read()).decode("ascii"))
        plt.close("all")
    except Exception:
        error_text = traceback.format_exc()
    finally:
        sys.stdout, sys.stderr = old_out, old_err
    return {
        "stdout": stdout_buf.getvalue(),
        "stderr": stderr_buf.getvalue(),
        "html": html_out,
        "images": images,
        "error": error_text,
        "varsJson": _vela_inspect_vars(),
    }
`);

  self.postMessage({
    type: "status",
    stage: "ready",
    message: "Python siap digunakan.",
  });
  return pyodide;
}

self.onmessage = async (event: MessageEvent) => {
  const msg = event.data as
    | { type: "init" }
    | { type: "mount"; files: Array<{ name: string; bytes: Uint8Array }> }
    | { type: "run"; cellId: string; code: string }
    | { type: "inspect" }
    | { type: "export_df"; varName: string }
    | { type: "install_pkg"; pkg: string };

  try {
    if (msg.type === "init") {
      await ensureRuntime();
      return;
    }

    const rt = await ensureRuntime();

    if (msg.type === "mount") {
      rt.FS.mkdirTree("/workspace");
      for (const file of msg.files) {
        rt.FS.writeFile(`/workspace/${file.name}`, file.bytes);
        rt.FS.writeFile(`/${file.name}`, file.bytes);
      }
      self.postMessage({ type: "mounted", count: msg.files.length });
      return;
    }

    if (msg.type === "inspect") {
      const varsJson = String(await rt.runPythonAsync("_vela_inspect_vars()"));
      self.postMessage({
        type: "variables",
        variables: JSON.parse(varsJson),
      });
      return;
    }

    if (msg.type === "export_df") {
      rt.globals.set("_vela_export_name", msg.varName);
      const csvText = String(
        await rt.runPythonAsync("_vela_export_df_csv(_vela_export_name)")
      );
      self.postMessage({
        type: "exported_df",
        varName: msg.varName,
        csvText,
      });
      return;
    }

    if (msg.type === "install_pkg") {
      const pkgName = msg.pkg.trim();
      if (!pkgName) return;
      self.postMessage({
        type: "pkg_status",
        status: "installing",
        pkg: pkgName,
        message: `Menginstal paket ${pkgName}…`,
      });
      try {
        if (!micropipReady) {
          await rt.loadPackage(["micropip"]);
          micropipReady = true;
        }
        rt.globals.set("_vela_pkg_name", pkgName);
        await rt.runPythonAsync(`
import micropip
await micropip.install(_vela_pkg_name)
`);
        self.postMessage({
          type: "pkg_status",
          status: "done",
          pkg: pkgName,
          message: `Paket '${pkgName}' berhasil diinstal.`,
        });
      } catch (pkgErr) {
        self.postMessage({
          type: "pkg_status",
          status: "error",
          pkg: pkgName,
          message:
            pkgErr instanceof Error
              ? pkgErr.message
              : `Gagal menginstal paket '${pkgName}'.`,
        });
      }
      return;
    }

    if (msg.type === "run") {
      rt.globals.set("_dora_code_input", msg.code);
      const resProxy = (await rt.runPythonAsync(
        "_dora_exec(_dora_code_input)"
      )) as {
        toJs: (opts?: {
          dict_converter?: typeof Object.fromEntries;
        }) => Record<string, unknown>;
        destroy: () => void;
      };
      const result = resProxy.toJs({ dict_converter: Object.fromEntries });
      resProxy.destroy();
      let variables: unknown[] = [];
      if (typeof result.varsJson === "string") {
        try {
          variables = JSON.parse(result.varsJson);
        } catch {
          variables = [];
        }
      }
      self.postMessage({
        type: "result",
        cellId: msg.cellId,
        result,
        variables,
      });
    }
  } catch (err) {
    self.postMessage({
      type: "fatal",
      cellId: "cellId" in msg ? msg.cellId : undefined,
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
