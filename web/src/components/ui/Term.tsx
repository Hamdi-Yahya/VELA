import type { ReactNode } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Link } from "react-router-dom";
import { GLOSSARY } from "../../content/glossary";

interface TermProps {
  id: string;
  children?: ReactNode;
}

/** Istilah teknis dengan garis bawah putus-putus + popover penjelasan awam */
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
          className="inline underline decoration-dashed underline-offset-4 decoration-muted hover:decoration-fg cursor-help text-inherit font-inherit"
        >
          {children ?? entry.term}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          sideOffset={6}
          align="start"
          className="z-50 w-72 bg-surface border border-line p-3.5 text-left"
          style={{
            borderRadius: "var(--radius-md)",
            boxShadow: "0 8px 24px rgb(0 0 0 / 0.08)",
          }}
        >
          <p className="text-xs font-semibold text-fg mb-1">{entry.term}</p>
          <p className="text-xs text-fg-2 leading-relaxed mb-2">{entry.definition}</p>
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

