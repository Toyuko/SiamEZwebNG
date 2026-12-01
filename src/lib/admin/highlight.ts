export type HighlightPart = { text: string; match: boolean };

const MAX_QUERY = 80;

/** Split text into matched and unmatched pieces for safe React rendering. */
export function splitHighlight(text: string, query: string): HighlightPart[] {
  const source = text ?? "";
  const q = query.trim().slice(0, MAX_QUERY);
  if (!q || !source) return [{ text: source, match: false }];

  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(escaped, "ig");
  const parts: HighlightPart[] = [];
  let last = 0;

  for (const match of source.matchAll(re)) {
    const index = match.index ?? 0;
    const token = match[0];
    if (!token) break;
    if (index > last) parts.push({ text: source.slice(last, index), match: false });
    parts.push({ text: token, match: true });
    last = index + token.length;
  }

  if (last < source.length) parts.push({ text: source.slice(last), match: false });
  return parts.length > 0 ? parts : [{ text: source, match: false }];
}
