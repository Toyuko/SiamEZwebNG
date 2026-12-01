type PerfEntry = {
  event: string;
  ms: number;
  at: number;
  extra?: Record<string, number | string>;
};

const recent: PerfEntry[] = [];
const MAX_ENTRIES = 40;
const SLOW_MS = 300;

/**
 * Record admin timing without customer identifiers, query text, or emails.
 * Slow calls are always logged. Faster calls are logged in development.
 */
export function logAdminTiming(
  event: string,
  startedAt: number,
  extra?: Record<string, number | string>
) {
  const ms = Date.now() - startedAt;
  const entry: PerfEntry = { event, ms, at: Date.now(), extra };
  recent.push(entry);
  if (recent.length > MAX_ENTRIES) recent.shift();

  const verbose = process.env.ADMIN_PERF_LOG === "verbose";
  if (verbose || ms >= SLOW_MS || process.env.NODE_ENV === "development") {
    console.info("[admin-perf]", JSON.stringify({ event, ms, ...extra }));
  }
  return ms;
}

export function recentAdminTimings(): PerfEntry[] {
  return recent.slice();
}
