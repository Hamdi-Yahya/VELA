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

async function ensureRuntime(): Promise<PyodideInterface> {
  if (pyodide) return pyodide;

  self.postMessage({ type: "status", stage: "loading", message: "Mengunduh runtime Python (Pyodide)…" });
  const pyodideUrl = "https://cdn.jsdelivr.net/pyodide/v0.27.4/full/pyodide.mjs";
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
import io, sys, base64, ast, traceback
import matplotlib
matplotlib.use("AGG")
import matplotlib.pyplot as plt
import pandas as pd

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
    }
`);

  self.postMessage({ type: "status", stage: "ready", message: "Python siap digunakan." });
  return pyodide;
}

self.onmessage = async (event: MessageEvent) => {
  const msg = event.data as
    | { type: "init" }
    | { type: "mount"; files: Array<{ name: string; bytes: Uint8Array }> }
    | { type: "run"; cellId: string; code: string };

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

    if (msg.type === "run") {
      rt.globals.set("_dora_code_input", msg.code);
      const resProxy = (await rt.runPythonAsync("_dora_exec(_dora_code_input)")) as {
        toJs: (opts?: { dict_converter?: typeof Object.fromEntries }) => Record<string, unknown>;
        destroy: () => void;
      };
      const result = resProxy.toJs({ dict_converter: Object.fromEntries });
      resProxy.destroy();
      self.postMessage({ type: "result", cellId: msg.cellId, result });
    }
  } catch (err) {
    self.postMessage({
      type: "fatal",
      cellId: "cellId" in msg ? msg.cellId : undefined,
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
