import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as RadixDialog from "@radix-ui/react-dialog";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Search,
  Database,
  BarChart2,
  Cpu,
  BookOpen,
  Compass,
  FileText,
  Eye,
  Code2,
  Network,
  Info,
  Sparkles,
  Sun,
  Moon,
  Monitor,
  Wand2,
  Trash2,
  RefreshCw,
  PanelLeft,
  CornerDownLeft,
  Download,
} from "lucide-react";
import { useUiStore } from "../../lib/store/useUiStore";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { applyTheme } from "../../lib/store/theme";
import { previewAnalysis } from "../../dev/preview";
import { useQuickClean } from "../../lib/hooks/useQuickClean";

interface CommandItem {
  id: string;
  group: "Navigasi" | "Dataset & Aksi" | "Tampilan";
  label: string;
  description: string;
  keywords: string[];
  icon: ReactNode;
  badge?: string;
  disabled?: boolean;
  onSelect: () => void;
}

interface CommandPaletteProps {
  onCheckApi?: () => void;
}

/** Command Palette global (Ctrl+K / Cmd+K) — lompat halaman, aksi dataset, dan tema */
export default function CommandPalette({ onCheckApi }: CommandPaletteProps) {
  const open = useUiStore((s) => s.commandPaletteOpen);
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const togglePalette = useUiStore((s) => s.toggleCommandPalette);
  const setTheme = useUiStore((s) => s.setTheme);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const addToast = useUiStore((s) => s.addToast);

  const analysis = useDatasetStore((s) => s.analysis);
  const sourceFile = useDatasetStore((s) => s.sourceFile);
  const setDataset = useDatasetStore((s) => s.setDataset);
  const clearDataset = useDatasetStore((s) => s.clear);

  const { runQuickClean, downloadActiveCsv, isCleaning } = useQuickClean();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Shortcut global Ctrl+K / Cmd+K
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        togglePalette();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePalette]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 10);
    }
  }, [open]);

  const closeAnd = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  const commands = useMemo<CommandItem[]>(() => {
    const navItems: CommandItem[] = [
      {
        id: "nav-overview",
        group: "Navigasi",
        label: "Overview",
        description: "Ringkasan kesehatan dataset, unggah file, dan langkah berikutnya",
        keywords: ["beranda", "home", "ringkasan", "upload", "mulai"],
        icon: <LayoutDashboard size={15} />,
        onSelect: () => closeAnd(() => navigate("/")),
      },
      {
        id: "nav-search",
        group: "Navigasi",
        label: "Cari Dataset Publik",
        description: "Temukan dataset dari Kaggle & Hugging Face langsung dari DORA",
        keywords: ["cari", "search", "kaggle", "huggingface", "publik"],
        icon: <Search size={15} />,
        onSelect: () => closeAnd(() => navigate("/cari-dataset")),
      },
      {
        id: "nav-dataset",
        group: "Navigasi",
        label: "Dataset & Pembersihan",
        description: "Pratinjau tabel, kualitas data, quick clean, dan riwayat versi lokal",
        keywords: ["tabel", "cleaning", "bersih", "missing", "duplikat", "versi"],
        icon: <Database size={15} />,
        badge: analysis ? `${analysis.profile.rows.toLocaleString("id-ID")} baris` : "Butuh data",
        onSelect: () => closeAnd(() => navigate("/dataset")),
      },
      {
        id: "nav-analysis",
        group: "Navigasi",
        label: "Analisis & Grafik Interaktif",
        description: "Statistik deskriptif, distribusi, korelasi, outlier, dan uji statistik",
        keywords: ["grafik", "chart", "statistik", "korelasi", "distribusi", "outlier", "eda"],
        icon: <BarChart2 size={15} />,
        badge: analysis ? `${analysis.profile.columns} kolom` : "Butuh data",
        onSelect: () => closeAnd(() => navigate("/analisis")),
      },
      {
        id: "nav-ml",
        group: "Navigasi",
        label: "ML Intelligence",
        description: "Deteksi tugas ML otomatis, rekomendasi model, dan evaluasi silang",
        keywords: ["machine learning", "model", "klasifikasi", "regresi", "evaluasi"],
        icon: <Cpu size={15} />,
        onSelect: () => closeAnd(() => navigate("/ml")),
      },
      {
        id: "nav-research",
        group: "Navigasi",
        label: "Pustaka Akademik",
        description: "Cari literatur ilmiah relevan, tren publikasi, dan cek akreditasi SINTA",
        keywords: ["paper", "jurnal", "sinta", "scopus", "sitasi", "riset"],
        icon: <BookOpen size={15} />,
        onSelect: () => closeAnd(() => navigate("/riset")),
      },
      {
        id: "nav-gap",
        group: "Navigasi",
        label: "Research Gap",
        description: "Identifikasi celah penelitian dari kumpulan literatur yang dianalisis",
        keywords: ["celah", "gap", "kebaruan", "novelty"],
        icon: <Compass size={15} />,
        onSelect: () => closeAnd(() => navigate("/riset?tab=gap")),
      },
      {
        id: "nav-report",
        group: "Navigasi",
        label: "Laporan Siap Cetak",
        description: "Susun laporan ringkas dengan pilihan seksi lalu cetak atau simpan PDF",
        keywords: ["pdf", "print", "cetak", "ringkasan", "ekspor"],
        icon: <FileText size={15} />,
        onSelect: () => closeAnd(() => navigate("/laporan")),
      },
      {
        id: "nav-vision",
        group: "Navigasi",
        label: "Vision Studio",
        description: "Analisis dataset gambar, distribusi kelas, resolusi, dan rekomendasi model CV",
        keywords: ["gambar", "image", "computer vision", "foto", "zip"],
        icon: <Eye size={15} />,
        onSelect: () => closeAnd(() => navigate("/vision")),
      },
      {
        id: "nav-editor",
        group: "Navigasi",
        label: "Editor Analisis (Python)",
        description: "Notebook Python Pyodide langsung di browser untuk eksplorasi kustom",
        keywords: ["python", "notebook", "pandas", "kode", "pyodide"],
        icon: <Code2 size={15} />,
        onSelect: () => closeAnd(() => navigate("/editor")),
      },
      {
        id: "nav-node-editor",
        group: "Navigasi",
        label: "Node Editor (Pipeline Visual)",
        description: "Rangkai alur kerja ML berbasis node dan ekspor ke skrip Python",
        keywords: ["node", "pipeline", "graf", "workflow", "visual"],
        icon: <Network size={15} />,
        onSelect: () => closeAnd(() => navigate("/node-editor")),
      },
      {
        id: "nav-about",
        group: "Navigasi",
        label: "Tentang & Glosarium",
        description: "Pelajari cara kerja DORA, arsitektur, dan kamus istilah data awam",
        keywords: ["glosarium", "bantuan", "info", "istilah"],
        icon: <Info size={15} />,
        onSelect: () => closeAnd(() => navigate("/tentang")),
      },
    ];

    const actionItems: CommandItem[] = [
      {
        id: "act-load-sample",
        group: "Dataset & Aksi",
        label: "Muat Data Contoh (Performa Mahasiswa)",
        description: "Coba seluruh fitur DORA instan dengan 18.420 baris data contoh",
        keywords: ["contoh", "sample", "demo", "preview"],
        icon: <Sparkles size={15} className="text-accent" />,
        badge: "Instan",
        onSelect: () =>
          closeAnd(() => {
            setDataset(previewAnalysis);
            addToast("Dataset contoh dimuat. Selamat menjelajah DORA!", "success", {
              action: { label: "Lihat Analisis", onClick: () => navigate("/analisis") },
            });
            navigate("/");
          }),
      },
      ...(analysis && sourceFile
        ? [
            {
              id: "act-clean-impute",
              group: "Dataset & Aksi" as const,
              label: "Quick Clean: Isi Nilai Kosong (Imputasi)",
              description: "Isi sel kosong otomatis memakai median/modus lalu analisis ulang",
              keywords: ["clean", "imputasi", "missing", "perbaiki", "otomatis"],
              icon: <Wand2 size={15} className="text-accent" />,
              disabled: isCleaning,
              onSelect: () =>
                closeAnd(() => {
                  void runQuickClean("impute");
                }),
            },
            {
              id: "act-clean-dups",
              group: "Dataset & Aksi" as const,
              label: "Quick Clean: Hapus Baris Duplikat",
              description: "Hapus baris yang sama persis untuk mencegah kebocoran data",
              keywords: ["clean", "duplikat", "duplicate", "hapus"],
              icon: <Wand2 size={15} className="text-accent" />,
              disabled: isCleaning,
              onSelect: () =>
                closeAnd(() => {
                  void runQuickClean("drop_duplicates");
                }),
            },
            {
              id: "act-download-csv",
              group: "Dataset & Aksi" as const,
              label: "Unduh CSV Dataset Aktif",
              description: `Simpan ${analysis.filename} ke komputer`,
              keywords: ["unduh", "download", "csv", "ekspor"],
              icon: <Download size={15} />,
              onSelect: () =>
                closeAnd(() => {
                  downloadActiveCsv();
                  addToast(`Mengunduh ${analysis.filename}`, "info");
                }),
            },
          ]
        : []),
      ...(analysis
        ? [
            {
              id: "act-clear-dataset",
              group: "Dataset & Aksi" as const,
              label: "Tutup / Hapus Dataset Aktif",
              description: `Lepaskan ${analysis.filename} dari sesi kerja saat ini`,
              keywords: ["hapus", "tutup", "clear", "reset"],
              icon: <Trash2 size={15} className="text-critical" />,
              onSelect: () =>
                closeAnd(() => {
                  clearDataset();
                  addToast("Dataset aktif dihapus dari sesi.", "info");
                }),
            },
          ]
        : []),
      ...(onCheckApi
        ? [
            {
              id: "act-check-api",
              group: "Dataset & Aksi" as const,
              label: "Periksa Koneksi Server API",
              description: "Ping ulang endpoint kesehatan backend DORA (/api/health)",
              keywords: ["api", "koneksi", "health", "server", "refresh"],
              icon: <RefreshCw size={15} />,
              onSelect: () =>
                closeAnd(() => {
                  onCheckApi();
                  addToast("Memeriksa koneksi backend API…", "info");
                }),
            },
          ]
        : []),
    ];

    const themeItems: CommandItem[] = [
      {
        id: "theme-light",
        group: "Tampilan",
        label: "Ganti ke Mode Terang",
        description: "Kanvas studio terang yang bersih untuk bacaan panjang",
        keywords: ["tema", "light", "terang", "putih"],
        icon: <Sun size={15} />,
        onSelect: () =>
          closeAnd(() => {
            setTheme("light");
            applyTheme("light");
            addToast("Tema diubah ke Mode Terang.", "info");
          }),
      },
      {
        id: "theme-dark",
        group: "Tampilan",
        label: "Ganti ke Mode Gelap",
        description: "Kanvas studio gelap dengan kontras nyaman di malam hari",
        keywords: ["tema", "dark", "gelap", "hitam"],
        icon: <Moon size={15} />,
        onSelect: () =>
          closeAnd(() => {
            setTheme("dark");
            applyTheme("dark");
            addToast("Tema diubah ke Mode Gelap.", "info");
          }),
      },
      {
        id: "theme-system",
        group: "Tampilan",
        label: "Ikuti Tema Sistem",
        description: "Sesuaikan otomatis dengan pengaturan tema perangkat",
        keywords: ["tema", "system", "sistem", "otomatis"],
        icon: <Monitor size={15} />,
        onSelect: () =>
          closeAnd(() => {
            setTheme("system");
            applyTheme("system");
            addToast("Tema mengikuti pengaturan sistem.", "info");
          }),
      },
      {
        id: "ui-toggle-sidebar",
        group: "Tampilan",
        label: "Ciutkan / Perluas Sidebar",
        description: "Ubah lebar bilah navigasi kiri untuk ruang kerja lebih lega",
        keywords: ["sidebar", "menu", "ciutkan", "collapse"],
        icon: <PanelLeft size={15} />,
        onSelect: () => closeAnd(() => toggleSidebar()),
      },
    ];

    return [...navItems, ...actionItems, ...themeItems];
  }, [
    analysis,
    sourceFile,
    isCleaning,
    navigate,
    setDataset,
    clearDataset,
    addToast,
    runQuickClean,
    downloadActiveCsv,
    onCheckApi,
    setTheme,
    toggleSidebar,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.group.toLowerCase().includes(q) ||
        c.keywords.some((k) => k.includes(q))
    );
  }, [commands, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const grouped = useMemo(() => {
    const order: CommandItem["group"][] = ["Dataset & Aksi", "Navigasi", "Tampilan"];
    return order
      .map((group) => ({
        group,
        items: filtered.filter((item) => item.group === group),
      }))
      .filter((g) => g.items.length > 0);
  }, [filtered]);

  const flatItems = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => (flatItems.length ? (i + 1) % flatItems.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) =>
        flatItems.length ? (i - 1 + flatItems.length) % flatItems.length : 0
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = flatItems[activeIndex];
      if (target && !target.disabled) target.onSelect();
    }
  };

  return (
    <RadixDialog.Root open={open} onOpenChange={setOpen}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-50 bg-inverse/45 backdrop-blur-[2px] animate-fade-in" />
        <RadixDialog.Content
          onKeyDown={handleKeyDown}
          aria-describedby={undefined}
          className="fixed z-50 top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[calc(100%-2rem)] max-w-xl bg-surface-elevated border border-line overflow-hidden animate-dialog-in focus:outline-none"
          style={{
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--shadow-lg)",
          }}
        >
          <RadixDialog.Title className="sr-only">Command Palette DORA</RadixDialog.Title>

          {/* Search input */}
          <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line bg-surface">
            <Search size={16} className="text-accent shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ketik halaman, aksi pembersihan, atau ubah tema…"
              className="flex-1 bg-transparent text-sm text-fg placeholder:text-muted focus:outline-none"
              aria-label="Cari perintah atau halaman"
            />
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono text-muted bg-subtle border border-line rounded">
              ESC
            </kbd>
          </div>

          {/* Results list */}
          <div className="max-h-[58vh] overflow-y-auto p-2">
            {grouped.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-medium text-fg">Tidak ada hasil untuk “{query}”</p>
                <p className="text-xs text-muted mt-1">
                  Coba kata kunci seperti “analisis”, “clean”, “ml”, “sinta”, atau “gelap”.
                </p>
              </div>
            ) : (
              grouped.map(({ group, items }) => (
                <div key={group} className="mb-2 last:mb-0">
                  <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">
                    {group}
                  </p>
                  <ul className="flex flex-col gap-0.5">
                    {items.map((item) => {
                      const idx = flatItems.indexOf(item);
                      const selected = idx === activeIndex;
                      return (
                        <li key={item.id}>
                          <button
                            type="button"
                            disabled={item.disabled}
                            onMouseEnter={() => setActiveIndex(idx)}
                            onClick={item.onSelect}
                            className={[
                              "w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors cursor-pointer disabled:opacity-40",
                              selected
                                ? "bg-accent-soft text-fg"
                                : "text-fg-2 hover:bg-subtle",
                            ].join(" ")}
                            style={{ borderRadius: "var(--radius-sm)" }}
                          >
                            <span
                              className={[
                                "flex items-center justify-center w-8 h-8 border shrink-0 transition-colors",
                                selected
                                  ? "bg-surface border-accent-border text-accent"
                                  : "bg-subtle border-line text-muted",
                              ].join(" ")}
                              style={{ borderRadius: "var(--radius-sm)" }}
                            >
                              {item.icon}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-medium text-fg truncate">
                                  {item.label}
                                </span>
                                {item.badge && (
                                  <span className="text-[10px] font-medium px-1.5 py-0.5 bg-subtle text-muted border border-line rounded shrink-0">
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-muted truncate mt-0.5">
                                {item.description}
                              </p>
                            </div>
                            {selected && (
                              <CornerDownLeft size={13} className="text-accent shrink-0" />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            )}
          </div>

          {/* Footer hints */}
          <div className="flex items-center justify-between px-4 py-2 border-t border-line bg-subtle/60 text-[11px] text-muted">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <kbd className="px-1 py-0.5 font-mono bg-surface border border-line rounded text-[10px]">
                  ↑↓
                </kbd>
                Navigasi
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="px-1 py-0.5 font-mono bg-surface border border-line rounded text-[10px]">
                  ↵
                </kbd>
                Jalankan
              </span>
            </div>
            <span className="tabular-nums">{flatItems.length} perintah tersedia</span>
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
