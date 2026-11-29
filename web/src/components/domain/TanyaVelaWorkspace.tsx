import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Bot,
  Check,
  Copy,
  Database,
  BookOpen,
  Cpu,
  Edit3,
  MessageSquarePlus,
  RefreshCw,
  Send,
  Settings2,
  Sparkles,
  Trash2,
} from "lucide-react";
import Card from "../ui/Card";
import Button from "../ui/Button";
import StatusBadge from "../ui/StatusBadge";
import { Dialog } from "../ui/Dialog";
import { Checkbox, Input, Select } from "../ui/Input";
import { useDatasetStore } from "../../lib/store/useDatasetStore";
import { useResearchStore } from "../../lib/store/useResearchStore";
import { useUiStore, type AiEngineMode } from "../../lib/store/useUiStore";
import {
  localDb,
  useLiveQuery,
  type ChatConversationEntry,
  type ChatMessageEntry,
} from "../../lib/local/db";
import {
  askVelaAssistant,
  getSavedGeminiKey,
  listLocalOllamaModels,
  saveGeminiKey,
} from "../../lib/academicExplainer";

/** Render teks markdown ringan (paragraf, daftar bullet/angka, **tebal**, *miring*, dan `kode` bersarang) */
function FormattedAnswer({ text }: { text: string }) {
  const renderCodeAndItalic = (segment: string, keyPrefix: string) => {
    const sub = segment.split(/(`[^`]+`|\*[^*]+\*)/g);
    return sub.map((tok, j) => {
      if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
        return (
          <code
            key={`${keyPrefix}-${j}`}
            className="px-1.5 py-0.5 bg-subtle border border-line font-mono text-[11.5px] text-fg font-normal"
            style={{ borderRadius: 4 }}
          >
            {tok.slice(1, -1)}
          </code>
        );
      }
      if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
        return (
          <em key={`${keyPrefix}-${j}`} className="italic">
            {tok.slice(1, -1)}
          </em>
        );
      }
      return <span key={`${keyPrefix}-${j}`}>{tok}</span>;
    });
  };

  const renderInline = (line: string) => {
    const tokens = line.split(/(\*\*[^*]+\*\*)/g);
    return tokens.map((tok, i) => {
      if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
        return (
          <strong key={i} className="font-semibold text-fg">
            {renderCodeAndItalic(tok.slice(2, -2), `b${i}`)}
          </strong>
        );
      }
      return <span key={i}>{renderCodeAndItalic(tok, `t${i}`)}</span>;
    });
  };

  const blocks = text.split(/\n{2,}/);

  return (
    <div className="space-y-2.5 text-[13px] text-fg-2 leading-relaxed">
      {blocks.map((block, bIdx) => {
        const lines = block.split("\n").filter((l) => l.trim().length > 0);
        const isList = lines.every((l) => /^(-|\*|\d+\.)\s+/.test(l.trim()));
        if (isList) {
          return (
            <ul key={bIdx} className="space-y-1 pl-4 list-disc">
              {lines.map((l, lIdx) => (
                <li key={lIdx}>
                  {renderInline(l.trim().replace(/^(-|\*|\d+\.)\s+/, ""))}
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={bIdx} className="whitespace-pre-line">
            {renderInline(block)}
          </p>
        );
      })}
    </div>
  );
}

interface TanyaVelaWorkspaceProps {
  compact?: boolean;
}

/** Ruang kerja Tanya VELA — setara TanyaDoraPage Desktop (master.md §10) dengan mode penuh & ringkas */
export default function TanyaVelaWorkspace({
  compact = false,
}: TanyaVelaWorkspaceProps) {
  const analysis = useDatasetStore((s) => s.analysis);
  const mlEvaluation = useDatasetStore((s) => s.mlEvaluation);
  const research = useResearchStore((s) => s.result);

  const aiMode = useUiStore((s) => s.aiMode);
  const geminiModel = useUiStore((s) => s.geminiModel);
  const ollamaUrl = useUiStore((s) => s.ollamaUrl);
  const ollamaModel = useUiStore((s) => s.ollamaModel);
  const setAiConfig = useUiStore((s) => s.setAiConfig);
  const addToast = useUiStore((s) => s.addToast);

  const conversations = useLiveQuery(
    () =>
      localDb.conversations.orderBy("updatedAt").reverse().limit(30).toArray(),
    [],
    [] as ChatConversationEntry[]
  );

  const [activeConvId, setActiveConvId] = useState<string>("");
  const [temporaryMode, setTemporaryMode] = useState(false);
  const [tempMessages, setTempMessages] = useState<ChatMessageEntry[]>([]);

  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiKeyDraft, setApiKeyDraft] = useState(() => getSavedGeminiKey());
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [checkingOllama, setCheckingOllama] = useState(false);

  const [renameTarget, setRenameTarget] = useState<ChatConversationEntry | null>(
    null
  );
  const [renameDraft, setRenameDraft] = useState("");

  const bottomRef = useRef<HTMLDivElement>(null);

  // Pilih percakapan terbaru otomatis bila belum ada
  useEffect(() => {
    if (!temporaryMode && !activeConvId && conversations.length > 0) {
      setActiveConvId(conversations[0].id);
    }
  }, [conversations, activeConvId, temporaryMode]);

  const storedMessages = useLiveQuery(
    () =>
      activeConvId && !temporaryMode
        ? localDb.chatMessages
            .where("conversationId")
            .equals(activeConvId)
            .sortBy("createdAt")
        : Promise.resolve([] as ChatMessageEntry[]),
    [activeConvId, temporaryMode],
    [] as ChatMessageEntry[]
  );

  const messages = temporaryMode ? tempMessages : storedMessages;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const quickPrompts = useMemo(() => {
    const list: string[] = [];
    if (analysis) {
      list.push("Buatkan narasi akademik dataset saya");
      list.push("Apa masalah kualitas & outlier utama?");
      list.push("Algoritma ML apa yang paling cocok?");
    }
    if (research?.papers?.length) {
      list.push("Rangkum research gap dari literatur aktif");
    }
    if (!list.length) {
      list.push("Apa itu outlier dan bagaimana menanganinya?");
      list.push("Jelaskan perbedaan klasifikasi dan regresi");
      list.push("Apa arti peringkat jurnal SINTA?");
    }
    return list.slice(0, 4);
  }, [analysis, research]);

  const createNewConversation = async (firstQuestion?: string) => {
    const now = new Date().toISOString();
    const entry: ChatConversationEntry = {
      id: crypto.randomUUID(),
      title: firstQuestion
        ? firstQuestion.slice(0, 44)
        : analysis
          ? `Diskusi — ${analysis.filename}`
          : "Percakapan Riset Baru",
      createdAt: now,
      updatedAt: now,
    };
    await localDb.conversations.put(entry);
    setTemporaryMode(false);
    setActiveConvId(entry.id);
    return entry.id;
  };

  const sendQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || sending) return;
    setDraft("");
    setSending(true);

    try {
      let convId = activeConvId;
      if (!temporaryMode && !convId) {
        convId = await createNewConversation(q);
      }

      const userMsg: ChatMessageEntry = {
        id: crypto.randomUUID(),
        conversationId: convId || "temp",
        role: "user",
        content: q,
        createdAt: new Date().toISOString(),
      };

      if (temporaryMode) {
        setTempMessages((prev) => [...prev, userMsg]);
      } else {
        await localDb.chatMessages.put(userMsg);
        const existing = await localDb.conversations.get(convId);
        if (existing) {
          await localDb.conversations.put({
            ...existing,
            title:
              existing.title === "Percakapan Riset Baru"
                ? q.slice(0, 44)
                : existing.title,
            updatedAt: new Date().toISOString(),
          });
        }
      }

      const historyPayload = messages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const reply = await askVelaAssistant({
        question: q,
        history: historyPayload,
        context: { analysis, mlEvaluation, research },
        mode: aiMode,
        geminiModel,
        ollamaUrl,
        ollamaModel,
      });

      const assistantMsg: ChatMessageEntry = {
        id: crypto.randomUUID(),
        conversationId: convId || "temp",
        role: "assistant",
        content: reply.fallbackNote
          ? `*Catatan: ${reply.fallbackNote}*\n\n${reply.answer}`
          : reply.answer,
        provider: reply.provider,
        sources: reply.sources,
        createdAt: new Date(Date.now() + 10).toISOString(),
      };

      if (temporaryMode) {
        setTempMessages((prev) => [...prev, assistantMsg]);
      } else {
        await localDb.chatMessages.put(assistantMsg);
      }
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(draft);
  };

  const handleRegenerateLast = async () => {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser || sending) return;
    await sendQuestion(lastUser.content);
  };

  const handleDeleteConversation = async (id: string) => {
    await Promise.all([
      localDb.conversations.delete(id),
      localDb.chatMessages.where("conversationId").equals(id).delete(),
    ]);
    if (activeConvId === id) {
      setActiveConvId("");
    }
    addToast("Percakapan dihapus.", "info");
  };

  const handleProbeOllama = async () => {
    setCheckingOllama(true);
    try {
      const models = await listLocalOllamaModels(ollamaUrl);
      setOllamaModels(models);
      if (models.length > 0 && !ollamaModel) {
        setAiConfig({ ollamaModel: models[0] });
      }
      addToast(
        models.length
          ? `Terhubung ke Ollama (${models.length} model ditemukan).`
          : "Ollama aktif, tetapi belum ada model terpasang.",
        models.length ? "success" : "warning"
      );
    } catch {
      addToast(
        "Ollama lokal tidak terdeteksi di alamat tersebut.",
        "warning"
      );
    } finally {
      setCheckingOllama(false);
    }
  };

  const handleSaveSettings = () => {
    saveGeminiKey(apiKeyDraft);
    setSettingsOpen(false);
    addToast("Pengaturan mesin Tanya VELA disimpan.", "success");
  };

  const providerLabel =
    aiMode === "backend_rag"
      ? "Backend RAG + DKB"
      : aiMode === "gemini"
        ? "Gemini API"
        : aiMode === "ollama"
          ? "Ollama Lokal"
          : aiMode === "auto" && getSavedGeminiKey()
            ? "Otomatis (Gemini + Lokal)"
            : "Akademik Lokal";

  return (
    <div
      className={
        compact
          ? "flex flex-col h-full min-h-0"
          : "grid grid-cols-1 lg:grid-cols-[250px_1fr] gap-5 items-stretch"
      }
    >
      {/* Sidebar Riwayat Percakapan (Mode Halaman Penuh) */}
      {!compact && (
        <Card
          padding="sm"
          className="flex flex-col justify-between gap-3 h-[640px]"
        >
          <div className="space-y-2.5 min-h-0 flex flex-col flex-1">
            <div className="flex items-center justify-between gap-1.5 px-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Riwayat Sesi
              </span>
              <Button
                variant="empiris"
                size="sm"
                icon={<MessageSquarePlus size={12} />}
                onClick={() => void createNewConversation()}
              >
                Baru
              </Button>
            </div>

            <div className="px-1">
              <Checkbox
                label="Percakapan sementara (tanpa riwayat)"
                checked={temporaryMode}
                onChange={(e) => {
                  setTemporaryMode(e.target.checked);
                  setTempMessages([]);
                }}
              />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-line border-t border-line pt-1">
              {conversations.length === 0 ? (
                <p className="text-xs text-muted p-3 text-center">
                  Belum ada riwayat diskusi tersimpan.
                </p>
              ) : (
                conversations.map((conv) => {
                  const active = !temporaryMode && conv.id === activeConvId;
                  return (
                    <div
                      key={conv.id}
                      className={[
                        "group flex items-center justify-between gap-1 px-2.5 py-2 text-xs transition-colors",
                        active
                          ? "bg-empiris-bg text-fg font-semibold"
                          : "hover:bg-subtle/60 text-fg-2",
                      ].join(" ")}
                      style={{ borderRadius: "var(--radius-sm)" }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setTemporaryMode(false);
                          setActiveConvId(conv.id);
                        }}
                        className="text-left truncate flex-1 cursor-pointer"
                      >
                        {conv.title}
                      </button>
                      <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setRenameTarget(conv);
                            setRenameDraft(conv.title);
                          }}
                          className="p-1 text-muted hover:text-fg cursor-pointer"
                          title="Ganti judul"
                        >
                          <Edit3 size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteConversation(conv.id)}
                          className="p-1 text-muted hover:text-critical cursor-pointer"
                          title="Hapus percakapan"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            icon={<Settings2 size={13} />}
            onClick={() => {
              setApiKeyDraft(getSavedGeminiKey());
              setSettingsOpen(true);
            }}
          >
            Mesin AI: {providerLabel}
          </Button>
        </Card>
      )}

      {/* Panel Chat Utama */}
      <div
        className={[
          "flex flex-col bg-surface border border-line overflow-hidden",
          compact ? "flex-1 min-h-0 border-0" : "h-[640px]",
        ].join(" ")}
        style={
          compact
            ? undefined
            : {
                borderRadius: "var(--radius-md)",
                boxShadow: "var(--card-shadow)",
              }
        }
      >
        {/* Strip Konteks Aktif */}
        <div className="px-4 py-2.5 bg-subtle/60 border-b border-line flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-muted font-medium">Konteks aktif:</span>
            {analysis ? (
              <StatusBadge kind="empiris" label={analysis.filename} />
            ) : (
              <span className="inline-flex items-center gap-1 text-muted">
                <Database size={11} /> Tanpa dataset
              </span>
            )}
            {mlEvaluation && <StatusBadge kind="good" label="Evaluasi ML" />}
            {research?.papers?.length ? (
              <StatusBadge
                kind="literatur"
                label={`${research.papers.length} paper`}
              />
            ) : null}
          </div>

          <div className="flex items-center gap-1.5">
            {compact && (
              <>
                <button
                  type="button"
                  onClick={() => void createNewConversation()}
                  className="text-xs text-muted hover:text-fg px-2 py-1 border border-line bg-surface cursor-pointer"
                  style={{ borderRadius: "var(--radius-sm)" }}
                  title="Mulai percakapan baru"
                >
                  + Baru
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setApiKeyDraft(getSavedGeminiKey());
                    setSettingsOpen(true);
                  }}
                  className="p-1.5 text-muted hover:text-fg border border-line bg-surface cursor-pointer"
                  style={{ borderRadius: "var(--radius-sm)" }}
                  title="Pengaturan Mesin AI (Lokal / Gemini / Ollama)"
                >
                  <Settings2 size={13} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* Daftar Pesan */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4 bg-bg/35">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-4 space-y-4">
              <div
                className="w-12 h-12 flex items-center justify-center bg-surface border border-empiris-border text-empiris"
                style={{
                  borderRadius: "var(--radius-md)",
                  boxShadow: "var(--card-shadow)",
                }}
              >
                <Sparkles size={20} strokeWidth={1.7} />
              </div>
              <div className="space-y-1.5 max-w-md">
                <h3 className="vela-heading text-[15px] font-semibold text-fg">
                  Tanyakan apa saja seputar dataset &amp; literaturmu
                </h3>
                <p className="text-xs text-muted leading-relaxed">
                  Tanya VELA membaca metrik profil, outlier, korelasi, kandidat
                  ML, serta hasil pencarian paper secara langsung. Berjalan
                  instan tanpa API key, atau sambungkan ke Gemini / Ollama.
                </p>
              </div>

              <div className="flex flex-wrap justify-center gap-2 max-w-lg pt-1">
                {quickPrompts.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => void sendQuestion(p)}
                    className="vela-pressable px-3 py-1.5 text-xs font-medium bg-surface hover:bg-empiris-bg border border-line hover:border-empiris-border text-fg-2 hover:text-empiris cursor-pointer"
                    style={{
                      borderRadius: 999,
                      boxShadow: "var(--card-shadow)",
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"} gap-1.5 vela-panel-enter`}
                >
                  <div
                    className={[
                      "max-w-[90%] px-4 py-3 border",
                      isUser
                        ? "bg-inverse text-on-inverse border-inverse text-[13px]"
                        : "bg-surface border-line",
                    ].join(" ")}
                    style={{
                      borderRadius: "var(--radius-md)",
                      boxShadow: isUser
                        ? "var(--btn-primary-highlight), 0 2px 6px rgba(15, 23, 42, 0.14)"
                        : "var(--card-shadow)",
                    }}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-line leading-relaxed">
                        {msg.content}
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line-subtle text-[11px]">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-empiris">
                            <Bot size={13} strokeWidth={1.8} />
                            VELA{" "}
                            <span className="text-muted font-normal">
                              ·{" "}
                              {msg.provider === "backend_rag"
                                ? "Backend RAG + DKB"
                                : msg.provider === "gemini"
                                  ? "Gemini"
                                  : msg.provider === "ollama"
                                    ? "Ollama"
                                    : "Akademik Lokal"}
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(msg.content);
                              setCopiedId(msg.id);
                              setTimeout(() => setCopiedId(null), 1400);
                            }}
                            className="inline-flex items-center gap-1 text-muted hover:text-fg transition-colors cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check size={11} className="text-good" />{" "}
                                Tersalin
                              </>
                            ) : (
                              <>
                                <Copy size={11} /> Salin
                              </>
                            )}
                          </button>
                        </div>

                        <FormattedAnswer text={msg.content} />

                        {msg.sources && msg.sources.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-line-subtle text-[10.5px] text-muted">
                            <span>Sumber bukti:</span>
                            {msg.sources.map((src) => (
                              <span
                                key={src}
                                className="px-2 py-0.5 bg-subtle border border-line text-fg-2 font-medium"
                                style={{ borderRadius: 999 }}
                              >
                                {src}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-muted px-2">
              <RefreshCw size={13} className="animate-spin text-empiris" />
              <span>Menyusun sintesis jawaban…</span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Form Input Pertanyaan */}
        <form
          onSubmit={handleSubmit}
          className="p-3 border-t border-line bg-surface space-y-2 shrink-0"
        >
          {messages.length > 0 && (
            <div className="flex items-center justify-between text-[11px] text-muted px-0.5">
              <div className="flex flex-wrap gap-1.5">
                {quickPrompts.slice(0, 2).map((p) => (
                  <button
                    key={p}
                    type="button"
                    disabled={sending}
                    onClick={() => void sendQuestion(p)}
                    className="hover:text-empiris underline underline-offset-2 cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={sending}
                onClick={() => void handleRegenerateLast()}
                className="inline-flex items-center gap-1 hover:text-fg cursor-pointer shrink-0"
              >
                <RefreshCw size={11} /> Buat ulang
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <div className="flex-1">
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Tanyakan kondisi dataset, kolom, outlier, metode ML, atau research gap…"
                aria-label="Tulis pertanyaan untuk Tanya VELA"
                disabled={sending}
              />
            </div>
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={sending}
              disabled={!draft.trim()}
              icon={<Send size={13} />}
            >
              Kirim
            </Button>
          </div>
        </form>
      </div>

      {/* Dialog Pengaturan Mesin AI (Lokal / Gemini BYOK / Ollama) */}
      <Dialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Pengaturan Mesin AI Tanya VELA"
        description="Sesuai arsitektur DORA/VELA: Mesin Akademik Lokal berjalan instan tanpa kunci apa pun, dengan opsi peningkatan Gemini API atau Ollama lokal."
        size="md"
      >
        <div className="space-y-4 text-xs">
          <Select
            label="Mode Mesin Penjawab"
            value={aiMode}
            onChange={(e) =>
              setAiConfig({ aiMode: e.target.value as AiEngineMode })
            }
            options={[
              {
                value: "auto",
                label:
                  "Otomatis (Pakai Gemini bila key tersedia, fallback Lokal)",
              },
              {
                value: "backend_rag",
                label: "Backend RAG + Knowledge Base DKB (Paritas Desktop)",
              },
              {
                value: "local",
                label: "Mesin Akademik Lokal VELA (100% Offline & Instan)",
              },
              { value: "gemini", label: "Google Gemini API (BYOK)" },
              {
                value: "ollama",
                label: "Ollama Lokal di Perangkat Ini (localhost:11434)",
              },
            ]}
          />

          {(aiMode === "auto" || aiMode === "gemini") && (
            <div
              className="p-3.5 bg-subtle/60 border border-line space-y-3"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <p className="font-semibold text-fg flex items-center gap-1.5">
                <Cpu size={13} className="text-empiris" />
                Konfigurasi Google Gemini API (Opsional)
              </p>
              <Input
                type="password"
                label="Gemini API Key (disimpan hanya di browser ini)"
                value={apiKeyDraft}
                onChange={(e) => setApiKeyDraft(e.target.value)}
                placeholder="AIzaSy..."
              />
              <Input
                label="Nama model Gemini"
                value={geminiModel}
                onChange={(e) => setAiConfig({ geminiModel: e.target.value })}
                placeholder="gemini-2.5-flash"
              />
            </div>
          )}

          {(aiMode === "ollama" || aiMode === "backend_rag") && (
            <div
              className="p-3.5 bg-subtle/60 border border-line space-y-3"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <div className="flex items-center justify-between">
                <p className="font-semibold text-fg flex items-center gap-1.5">
                  <BookOpen size={13} className="text-literatur" />
                  {aiMode === "backend_rag"
                    ? "Koneksi Ollama Backend RAG + DKB (Opsional)"
                    : "Koneksi Ollama Lokal"}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={checkingOllama}
                  onClick={() => void handleProbeOllama()}
                >
                  Periksa model
                </Button>
              </div>
              <Input
                label="URL Server Ollama"
                value={ollamaUrl}
                onChange={(e) => setAiConfig({ ollamaUrl: e.target.value })}
                placeholder="http://127.0.0.1:11434"
              />
              {ollamaModels.length > 0 ? (
                <Select
                  label="Pilih model terpasang"
                  value={ollamaModel}
                  onChange={(e) => setAiConfig({ ollamaModel: e.target.value })}
                  options={ollamaModels.map((m) => ({ value: m, label: m }))}
                />
              ) : (
                <Input
                  label="Nama model Ollama"
                  value={ollamaModel}
                  onChange={(e) => setAiConfig({ ollamaModel: e.target.value })}
                  placeholder="Contoh: qwen2.5:7b atau llama3.2"
                />
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSettingsOpen(false)}
            >
              Tutup
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleSaveSettings}
            >
              Simpan pengaturan
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Dialog Ganti Judul Percakapan */}
      <Dialog
        open={!!renameTarget}
        onClose={() => setRenameTarget(null)}
        title="Ganti judul percakapan"
        size="sm"
      >
        <div className="space-y-4 text-xs">
          <Input
            label="Judul baru"
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setRenameTarget(null)}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={async () => {
                if (renameTarget && renameDraft.trim()) {
                  await localDb.conversations.put({
                    ...renameTarget,
                    title: renameDraft.trim(),
                  });
                }
                setRenameTarget(null);
              }}
            >
              Simpan
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
