import type { ReactNode } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Link } from "react-router-dom";
import { GLOSSARY } from "../../content/glossary";

interface TermProps {
  id: string;
  children?: ReactNode;
}

/** Istilah teknis dengan garis bawah putus-putus + popover glosarium (design.md §7.2) */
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
          className="inline underline decoration-dashed underline-offset-4 decoration-muted hover:decoration-fg transition-colors duration-[120ms] ease-out cursor-help text-inherit font-inherit"
        >
          {children ?? entry.term}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          align="start"
          className="z-50 w-72 max-w-[calc(100vw-2rem)] bg-surface border border-line p-3.5 text-left dora-panel-enter"
          style={{
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--popover-shadow)",
          }}
        >
          <p className="text-[13px] font-semibold text-fg mb-1">{entry.term}</p>
          <p className="text-[13px] text-fg-2 leading-relaxed mb-2">
            {entry.definition}
          </p>
          {entry.example && (
            <p
              className="text-xs text-fg-2 bg-subtle px-2.5 py-1.5 mb-2 leading-relaxed"
              style={{ borderRadius: "var(--radius-sm)" }}
            >
              <span className="font-medium text-fg">Contoh: </span>
              {entry.example}
            </p>
          )}
          <p className="text-xs text-muted leading-relaxed mb-2.5">
            <span className="font-medium text-fg-2">Kenapa penting: </span>
            {entry.why}
          </p>
          <Link
            to={`/tentang#glosarium-${entry.id}`}
            className="text-xs font-medium text-fg underline underline-offset-4 hover:opacity-80"
          >
            Baca di glosarium
          </Link>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
