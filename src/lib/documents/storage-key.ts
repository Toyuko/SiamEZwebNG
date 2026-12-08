/**
 * Allow-list for document `storageKey` values supplied by API clients
 * (audit 2026-12, finding SEC-07). Keys are shown to staff as download links,
 * so arbitrary URLs would let a customer plant phishing links in the admin UI.
 */
const BLOB_HOST_SUFFIX = ".public.blob.vercel-storage.com";

export function isTrustedStorageKey(key: string): boolean {
  if (key.length > 2048) return false;
  // Local/dev placeholder keys produced by uploadAndCreateDocument without blob storage.
  if (key.startsWith("mock://documents/")) return process.env.NODE_ENV !== "production";
  let url: URL;
  try {
    url = new URL(key);
  } catch {
    return false;
  }
  return url.protocol === "https:" && url.hostname.endsWith(BLOB_HOST_SUFFIX);
}
