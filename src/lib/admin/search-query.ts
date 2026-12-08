export const ADMIN_SEARCH_MIN_CHARS = 2;
export const ADMIN_SEARCH_DEBOUNCE_MS = 200;
export const ADMIN_SEARCH_CACHE_MS = 15_000;

/** Bound the string that reaches ILIKE so a pasted document cannot scan the table. */
export function normalizeAdminSearchQuery(query: string): string {
  return query.trim().slice(0, 80);
}

export function shouldRunAdminSearch(query: string): boolean {
  return normalizeAdminSearchQuery(query).length >= ADMIN_SEARCH_MIN_CHARS;
}
