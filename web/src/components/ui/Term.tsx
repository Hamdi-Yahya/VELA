import type { ReactNode } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Link } from "react-router-dom";
import { BookOpen, Lightbulb, ArrowUpRight } from "lucide-react";
import { GLOSSARY } from "../../content/glossary";

interface TermProps {
  id: string;
  children?: ReactNode;
}

/** Istilah teknis dengan garis bawah aksen putus-putus + mini glossary card interaktif */
export default function Term({ id, children }: TermProps) {
  const entry = GLOSSARY[id];
  if (!entry) {
    return <span>{children ?? id}</span>;
  }

  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          className="inline underline decoration-dashed underline-offset-4 decoration-accent/60 hover:decoration-accent hover:text-accent transition-colors cursor-help text-inherit font-inherit"
        >
          {children ?? entry.term}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={8}
          align="start"
          className="z-50 w-80 max-w-[calc(100vw-2rem)] bg-surface-elevated border border-line overflow-hidden text-left animate-popover-in"
          style={{
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--shadow-lg)",
          }}
        >
          {/* Mini glossary header */}
          <div className="flex items-center gap-2 px-3.5 py-2.5 bg-accent-soft/55 border-b border-line">
            <BookOpen size={13} className="text-accent shrink-0" />
            <p className="text-xs font-semibold text-fg truncate">{entry.term}</p>
            <span className="ml-auto text-[10px] font-medium text-accent uppercase tracking-wider">
              Glosarium
            </span>
          </div>

          <div className="p-3.5 space-y-2.5">
            <p className="text-xs text-fg leading-relaxed">{entry.definition}</p>

            {entry.example && (
              <div
                className="flex items-start gap-2 bg-subtle/80 border border-line/80 px-2.5 py-2 text-[11px] text-fg-2 leading-relaxed"
                style={{ borderRadius: "var(--radius-sm)" }}
              >
                <Lightbulb size={13} className="text-warning shrink-0 mt-0.5" />
                <span>
                  <strong className="text-fg">Contoh:</strong> {entry.example}
                </span>
              </div>
            )}

            <p className="text-[11px] text-muted leading-relaxed">
              <span className="font-semibold text-fg-2">Kenapa penting: </span>
              {entry.why}
            </p>

            <div className="pt-2 border-t border-line flex items-center justify-end">
              <Link
                to={`/tentang#glosarium-${entry.id}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline underline-offset-4"
              >
                Buka kamus lengkap
                <ArrowUpRight size={12} />
              </Link>
            </div>
          </div>
          <Popover.Arrow className="fill-line" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
