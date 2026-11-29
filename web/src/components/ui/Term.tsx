import type { ReactNode } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Link } from "react-router-dom";
import { BookOpen } from "lucide-react";
import { GLOSSARY } from "../../content/glossary";

interface TermProps {
  id: string;
  children?: ReactNode;
}

/** Istilah teknis dengan garis bawah putus-putus + origin-aware mini glossary card */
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
          className="inline underline decoration-dashed underline-offset-4 decoration-empiris/60 hover:decoration-empiris hover:text-fg transition-colors duration-[120ms] ease-out cursor-help text-inherit font-inherit"
        >
          {children ?? entry.term}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={8}
          align="start"
          className="z-50 w-76 max-w-[calc(100vw-2rem)] bg-surface border border-line p-4 text-left vela-popover-content"
          style={{
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--popover-shadow)",
          }}
        >
          <div className="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-empiris mb-1">
            <BookOpen size={11} strokeWidth={1.8} />
            Glosarium VELA
          </div>
          <p className="vela-heading text-[14px] font-semibold text-fg mb-1.5">
            {entry.term}
          </p>
          <p className="text-[12.5px] text-fg-2 leading-relaxed mb-2.5">
            {entry.definition}
          </p>
          {entry.example && (
            <p
              className="text-xs text-fg-2 bg-subtle/80 border border-line px-2.5 py-2 mb-2.5 leading-relaxed"
              style={{ borderRadius: "var(--radius-xs)" }}
            >
              <span className="font-semibold text-fg">Contoh: </span>
              {entry.example}
            </p>
          )}
          <p className="text-xs text-muted leading-relaxed mb-3">
            <span className="font-semibold text-fg-2">Kenapa penting: </span>
            {entry.why}
          </p>
          <Link
            to={`/tentang#glosarium-${entry.id}`}
            className="text-xs font-semibold text-empiris hover:underline underline-offset-4"
          >
            Baca lengkap di glosarium →
          </Link>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
