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
  FileSpreadsheet,
  Sun,
  Moon,
  Monitor,
  SlidersHorizontal,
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
import { formatInt } from "../../lib/format";

interface CommandItem {
  id: string;
  group: "Dataset & Aksi" | "Navigasi" | "Tampilan";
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

/** Command Palette global VELA (Ctrl+K / Cmd+K) — instan tanpa lag animasi (prinsip Raycast) */
export default function CommandPalette({ onCheckApi }: CommandPaletteProps) {
  const open = useUiStore((s) => s.commandPaletteOpen);
  const setOpen = useUiStore((s) => s.setCommandPaletteOpen);
  const togglePalette = useUiStore((s) => s.toggleCommandPalette);
  const setTheme = useUiStore((s) => s.setTheme);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const openProjects = useUiStore((s) => s.setProjectModalOpen);
  const setCopilotOpen = useUiStore((s) => s.setCopilotOpen);
  const startTour = useUiStore((s) => s.startTour);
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
      setTimeout(() => inputRef.current?.focus(), 0);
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
        label: "Overview (Workspace)",
        description: "Ringkasan kondisi dataset, unggah file CSV, dan langkah berikutnya",
        keywords: ["workspace", "overview", "ringkasan", "upload", "mulai"],
        icon: <LayoutDashboard size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => navigate("/workspace")),
      },
      {
        id: "nav-profiling-home",
        group: "Navigasi",
        label: "Beranda Profil VELA",
        description: "Kembali ke halaman profil, showcase pratinjau, & panduan instalasi VELA",
        keywords: ["profil", "landing", "beranda", "home", "showcase", "tim"],
        icon: <Compass size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => navigate("/")),
      },
      {
        id: "nav-tanya-vela",
        group: "Navigasi",
        label: "Tanya VELA (Asisten Riset AI)",
        description: "Diskusi interaktif & sintesis narasi akademik dari dataset/literatur aktif",
        keywords: ["ai", "chat", "tanya", "copilot", "gemini", "ollama", "akademik"],
        icon: <Compass size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => navigate("/tanya-vela")),
      },
      {
        id: "act-copilot-drawer",
        group: "Dataset & Aksi",
        label: "Buka Panel Samping Tanya VELA (Ctrl+J)",
        description: "Tampilkan asisten AI di sebelah kanan halaman aktif",
        keywords: ["copilot", "drawer", "chat", "tanya"],
        icon: <Compass size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => setCopilotOpen(true)),
      },
      {
        id: "nav-search",
        group: "Navigasi",
        label: "Cari Dataset",
        description: "Temukan dataset publik dari Hugging Face, Kaggle, Zenodo, dan OpenML",
        keywords: ["cari", "search", "kaggle", "huggingface", "publik"],
        icon: <Search size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => navigate("/cari-dataset")),
      },
      {
        id: "nav-dataset",
        group: "Navigasi",
        label: "Dataset",
        description: "Kamus data, pratinjau tabel, pembersihan, dan riwayat versi lokal",
        keywords: ["tabel", "cleaning", "bersih", "missing", "duplikat", "versi"],
        icon: <Database size={15} strokeWidth={1.6} />,
        badge: analysis ? `${formatInt(analysis.profile.rows)} baris` : "butuh data",
        onSelect: () => closeAnd(() => navigate("/dataset")),
      },
      {
        id: "nav-analysis",
        group: "Navigasi",
        label: "Analisis",
        description: "Ringkasan masalah, statistik, sebaran nilai, nilai kosong, outlier, korelasi",
        keywords: ["grafik", "statistik", "korelasi", "distribusi", "outlier"],
        icon: <BarChart2 size={15} strokeWidth={1.6} />,
        badge: analysis ? `${formatInt(analysis.profile.columns)} kolom` : "butuh data",
        onSelect: () => closeAnd(() => navigate("/analisis")),
      },
      {
        id: "nav-ml",
        group: "Navigasi",
        label: "ML Intelligence",
        description: "Deteksi tugas ML, rekomendasi metode, uji model, dan katalog",
        keywords: ["machine learning", "model", "klasifikasi", "regresi", "evaluasi"],
        icon: <Cpu size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => navigate("/ml")),
      },
      {
        id: "nav-research",
        group: "Navigasi",
        label: "Pustaka & SINTA",
        description: "Cari paper akademik dan verifikasi akreditasi SINTA / indeks jurnal",
        keywords: ["paper", "jurnal", "sinta", "scopus", "sitasi", "riset"],
        icon: <BookOpen size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => navigate("/riset")),
      },
      {
        id: "nav-gap",
        group: "Navigasi",
        label: "Research Gap",
        description: "Identifikasi celah penelitian dari literatur yang ditemukan",
        keywords: ["celah", "gap", "kebaruan"],
        icon: <Compass size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => navigate("/riset?tab=gap")),
      },
      {
        id: "nav-report",
        group: "Navigasi",
        label: "Laporan",
        description: "Pratinjau laporan A4 siap cetak PDF atau unduh HTML",
        keywords: ["pdf", "print", "cetak", "ringkasan", "ekspor"],
        icon: <FileText size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => navigate("/laporan")),
      },
      {
        id: "nav-editor",
        group: "Navigasi",
        label: "Editor Analisis",
        description: "Notebook Python lokal (Pyodide) di browser",
        keywords: ["python", "notebook", "pandas", "kode", "pyodide"],
        icon: <Code2 size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => navigate("/editor")),
      },
      {
        id: "nav-node-editor",
        group: "Navigasi",
        label: "Node Editor",
        description: "Rangkai pipeline ML berbasis node lalu ekspor ke kode Python",
        keywords: ["node", "pipeline", "graf"],
        icon: <Network size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => navigate("/node-editor")),
      },
      {
        id: "nav-vision",
        group: "Navigasi",
        label: "Vision",
        description: "Periksa kesiapan koleksi gambar, video, atau arsip ZIP",
        keywords: ["gambar", "image", "zip", "video"],
        icon: <Eye size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => navigate("/vision")),
      },
      {
        id: "nav-settings",
        group: "Navigasi",
        label: "Pengaturan & Aksesibilitas (Hover TTS / Skala UI)",
        description: "Aktifkan text-to-speech saat hover, pilih suara, kecepatan baca, dan skala 70%–150%",
        keywords: ["pengaturan", "settings", "aksesibilitas", "tts", "suara", "skala", "zoom"],
        icon: <SlidersHorizontal size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => navigate("/pengaturan")),
      },
      {
        id: "nav-about",
        group: "Navigasi",
        label: "Tentang VELA & Glosarium",
        description: "Filosofi VELA, kamus istilah data, dan penyimpanan lokal",
        keywords: ["glosarium", "bantuan", "info", "istilah", "vela"],
        icon: <Info size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => navigate("/tentang")),
      },
    ];

    const actionItems: CommandItem[] = [
      {
        id: "act-projects",
        group: "Dataset & Aksi",
        label: "Buka / Simpan Proyek Riset (.vela.json)",
        description: "Kelola snapshot sesi riset lengkap di browser atau file portabel",
        keywords: ["proyek", "project", "simpan", "save", "load", "vela"],
        icon: <Compass size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => openProjects(true)),
      },
      {
        id: "act-tour",
        group: "Tampilan",
        label: "Mulai Tur Panduan VELA",
        description: "Lihat tur interaktif 4 langkah mengenal fitur utama VELA",
        keywords: ["tur", "tour", "panduan", "onboarding", "bantuan"],
        icon: <Compass size={15} strokeWidth={1.6} />,
        onSelect: () =>
          closeAnd(() => {
            navigate("/workspace");
            startTour();
          }),
      },
      {
        id: "act-load-sample",
        group: "Dataset & Aksi",
        label: "Muat data contoh pratinjau",
        description: "Lihat workspace VELA memakai data performa mahasiswa (18.420 baris)",
        keywords: ["contoh", "sample", "demo", "preview"],
        icon: <FileSpreadsheet size={15} strokeWidth={1.6} />,
        onSelect: () =>
          closeAnd(() => {
            setDataset(previewAnalysis);
            addToast("Data contoh pratinjau dimuat.", "success", {
              action: { label: "Buka Analisis", onClick: () => navigate("/analisis") },
            });
            navigate("/workspace");
          }),
      },
      ...(analysis && sourceFile
        ? [
            {
              id: "act-clean-impute",
              group: "Dataset & Aksi" as const,
              label: "Isi nilai kosong otomatis (imputasi)",
              description: "Isi sel kosong memakai median/modus lalu analisis ulang",
              keywords: ["clean", "imputasi", "missing", "perbaiki"],
              icon: <SlidersHorizontal size={15} strokeWidth={1.6} />,
              disabled: isCleaning,
              onSelect: () =>
                closeAnd(() => {
                  void runQuickClean("impute");
                }),
            },
            {
              id: "act-clean-dups",
              group: "Dataset & Aksi" as const,
              label: "Hapus baris duplikat",
              description: "Hapus baris yang isinya sama persis lalu analisis ulang",
              keywords: ["clean", "duplikat", "hapus"],
              icon: <SlidersHorizontal size={15} strokeWidth={1.6} />,
              disabled: isCleaning,
              onSelect: () =>
                closeAnd(() => {
                  void runQuickClean("drop_duplicates");
                }),
            },
            {
              id: "act-download-csv",
              group: "Dataset & Aksi" as const,
              label: "Unduh CSV aktif",
              description: `Simpan ${analysis.filename} ke komputer kamu`,
              keywords: ["unduh", "download", "csv"],
              icon: <Download size={15} strokeWidth={1.6} />,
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
              label: "Tutup dataset aktif",
              description: `Lepaskan ${analysis.filename} dari sesi saat ini`,
              keywords: ["hapus", "tutup", "clear", "reset"],
              icon: <Trash2 size={15} strokeWidth={1.6} />,
              onSelect: () =>
                closeAnd(() => {
                  clearDataset();
                  addToast("Dataset aktif ditutup.", "info");
                }),
            },
          ]
        : []),
      ...(onCheckApi
        ? [
            {
              id: "act-check-api",
              group: "Dataset & Aksi" as const,
              label: "Periksa koneksi server API",
              description: "Cek ulang status backend /api/health",
              keywords: ["api", "koneksi", "health", "server"],
              icon: <RefreshCw size={15} strokeWidth={1.6} />,
              onSelect: () =>
                closeAnd(() => {
                  onCheckApi();
                  addToast("Memeriksa koneksi backend…", "info");
                }),
            },
          ]
        : []),
    ];

    const themeItems: CommandItem[] = [
      {
        id: "theme-light",
        group: "Tampilan",
        label: "Ganti ke mode Terang",
        description: "Tampilan alabaster terang dengan kontras tinggi",
        keywords: ["tema", "light", "terang"],
        icon: <Sun size={15} strokeWidth={1.6} />,
        onSelect: () =>
          closeAnd(() => {
            setTheme("light");
            applyTheme("light");
          }),
      },
      {
        id: "theme-dark",
        group: "Tampilan",
        label: "Ganti ke mode Gelap",
        description: "Tampilan obsidian gelap yang nyaman di ruang redup",
        keywords: ["tema", "dark", "gelap"],
        icon: <Moon size={15} strokeWidth={1.6} />,
        onSelect: () =>
          closeAnd(() => {
            setTheme("dark");
            applyTheme("dark");
          }),
      },
      {
        id: "theme-system",
        group: "Tampilan",
        label: "Ikuti tema Sistem",
        description: "Sesuaikan otomatis dengan pengaturan perangkat kamu",
        keywords: ["tema", "system", "sistem"],
        icon: <Monitor size={15} strokeWidth={1.6} />,
        onSelect: () =>
          closeAnd(() => {
            setTheme("system");
            applyTheme("system");
          }),
      },
      {
        id: "ui-toggle-sidebar",
        group: "Tampilan",
        label: "Ciutkan / perluas sidebar",
        description: "Ubah lebar navigasi kiri antara 256px dan 68px",
        keywords: ["sidebar", "menu", "ciutkan"],
        icon: <PanelLeft size={15} strokeWidth={1.6} />,
        onSelect: () => closeAnd(() => toggleSidebar()),
      },
    ];

    return [...actionItems, ...navItems, ...themeItems];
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
    openProjects,
    setCopilotOpen,
    startTour,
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
        <RadixDialog.Overlay className="fixed inset-0 z-50 bg-inverse/45 backdrop-blur-[2px]" />
        <RadixDialog.Content
          onKeyDown={handleKeyDown}
          aria-describedby={undefined}
          className="fixed z-50 top-[16vh] left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-xl bg-surface border border-line overflow-hidden focus:outline-none"
          style={{
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--popover-shadow)",
          }}
        >
          <RadixDialog.Title className="sr-only">Pencarian Cepat VELA</RadixDialog.Title>

          <div className="flex items-center gap-3 px-4 py-3.5 border-b border-line bg-surface">
            <Search size={15} strokeWidth={1.7} className="text-empiris shrink-0" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ketik nama halaman, aksi dataset, atau tema…"
              className="flex-1 bg-transparent text-sm text-fg placeholder:text-muted focus:outline-none"
              aria-label="Cari perintah atau halaman"
            />
            <kbd className="hidden sm:inline-flex vela-kbd">ESC</kbd>
          </div>

          <div className="max-h-[54vh] overflow-y-auto overscroll-contain p-2">
            {grouped.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-sm font-semibold text-fg">
                  Tidak ada hasil untuk “{query}”
                </p>
                <p className="text-xs text-muted mt-1">
                  Coba kata kunci seperti “analisis”, “dataset”, “ml”, “sinta”, atau “gelap”.
                </p>
              </div>
            ) : (
              grouped.map(({ group, items }) => (
                <div key={group} className="mb-2.5 last:mb-0">
                  <p className="px-2.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted">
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
                              "w-full flex items-center gap-3 px-3 py-2 text-left cursor-pointer disabled:opacity-40 border",
                              selected
                                ? "bg-empiris-bg/75 border-empiris-border text-fg"
                                : "border-transparent text-fg-2 hover:bg-subtle/70",
                            ].join(" ")}
                            style={{ borderRadius: "var(--radius-sm)" }}
                          >
                            <span
                              className={[
                                "shrink-0",
                                selected ? "text-empiris" : "text-muted",
                              ].join(" ")}
                            >
                              {item.icon}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <span className="text-[13px] font-semibold text-fg truncate">
                                  {item.label}
                                </span>
                                {item.badge && (
                                  <span
                                    className="text-[10.5px] font-medium px-1.5 py-[2px] bg-surface text-muted border border-line shrink-0 tabular-nums"
                                    style={{ borderRadius: 999 }}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-muted truncate mt-0.5">
                                {item.description}
                              </p>
                            </div>
                            {selected && (
                              <CornerDownLeft
                                size={13}
                                strokeWidth={1.7}
                                className="text-empiris shrink-0"
                              />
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

          <div className="flex items-center justify-between px-4 py-2.5 border-t border-line bg-subtle/60 text-xs text-muted">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <kbd className="vela-kbd">↑↓</kbd> Navigasi
              </span>
              <span className="inline-flex items-center gap-1">
                <kbd className="vela-kbd">↵</kbd> Pilih
              </span>
            </div>
            <span className="tabular-nums font-medium">{flatItems.length} perintah</span>
          </div>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
