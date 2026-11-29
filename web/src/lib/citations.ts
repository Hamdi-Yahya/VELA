import type { ResearchPaper } from "./types";

export function formatCitationApa(p: ResearchPaper): string {
  const authors = p.authors?.length
    ? p.authors.length > 3
      ? `${p.authors[0]} et al.`
      : p.authors.join(", ")
    : "Anonim";
  const year = p.year ? `(${p.year})` : "(n.d.)";
  const venue = p.venue ? ` ${p.venue}.` : "";
  const doi = p.doi ? ` https://doi.org/${p.doi}` : p.url ? ` ${p.url}` : "";
  return `${authors} ${year}. ${p.title}.${venue}${doi}`;
}

export function formatCitationBibtex(p: ResearchPaper, index = 0): string {
  const firstAuthor =
    (p.authors?.[0] ?? "author")
      .split(/\s+/)
      .pop()
      ?.toLowerCase()
      .replace(/[^a-z0-9]/g, "") || "ref";
  const key = `${firstAuthor}${p.year ?? "nd"}${index > 0 ? `_${index}` : ""}`;
  return `@article{${key},
  title = {${p.title}},
  author = {${(p.authors ?? ["Unknown"]).join(" and ")}},
  year = {${p.year ?? ""}},
  journal = {${p.venue ?? ""}},
  doi = {${p.doi ?? ""}},
  url = {${p.url ?? ""}}
}`;
}

/** Format standar RIS untuk impor satu klik ke Mendeley, Zotero, & EndNote */
export function formatCitationRis(p: ResearchPaper): string {
  const lines: string[] = ["TY  - JOUR"];
  lines.push(`TI  - ${p.title}`);
  for (const author of p.authors ?? []) {
    if (author.trim()) lines.push(`AU  - ${author.trim()}`);
  }
  if (p.year) lines.push(`PY  - ${p.year}`);
  if (p.venue) lines.push(`JO  - ${p.venue}`);
  if (p.doi) lines.push(`DO  - ${p.doi}`);
  if (p.url) lines.push(`UR  - ${p.url}`);
  if (p.abstract) {
    lines.push(`AB  - ${p.abstract.replace(/[\r\n]+/g, " ")}`);
  }
  lines.push("ER  - ");
  return lines.join("\r\n");
}

export function downloadTextFile(
  filename: string,
  content: string,
  mime = "text/plain;charset=utf-8"
): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
