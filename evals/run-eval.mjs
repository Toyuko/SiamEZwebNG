#!/usr/bin/env node
/**
 * Runs evals/ai-eval-messages.json against the concierge API (as a guest, single-turn)
 * and writes raw replies to evals/results/<label>.json for manual scoring.
 *
 * Usage: node evals/run-eval.mjs <label> [baseUrl]
 *   e.g. node evals/run-eval.mjs baseline http://localhost:3000
 * Requires a running dev server. Sends no cookies, so it exercises the guest path.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const label = process.argv[2] ?? "run";
const baseUrl = (process.argv[3] ?? "http://localhost:3000").replace(/\/$/, "");
const messages = JSON.parse(fs.readFileSync(path.join(here, "ai-eval-messages.json"), "utf8"));

const results = [];
for (const item of messages) {
  const started = Date.now();
  try {
    const res = await fetch(`${baseUrl}/api/v1/concierge/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: item.message, locale: item.locale, history: [] }),
    });
    const json = await res.json().catch(() => null);
    const data = json?.data ?? json ?? {};
    results.push({
      ...item,
      status: res.status,
      ms: Date.now() - started,
      mode: data.mode ?? null,
      notice: data.notice ?? null,
      content: data.content ?? null,
      recommendations: (data.recommendations ?? []).map((r) => r.slug),
      deepLinks: (data.deepLinks ?? []).map((l) => ({ label: l.label, href: l.href })),
    });
  } catch (error) {
    results.push({ ...item, status: 0, error: String(error) });
  }
  // Stay under the API route's 30 requests/minute limit.
  await new Promise((r) => setTimeout(r, 2100));
}

const outDir = path.join(here, "results");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, `${label}.json`);
fs.writeFileSync(outFile, JSON.stringify(results, null, 2) + "\n");
console.log(`wrote ${results.length} results to ${path.relative(process.cwd(), outFile)}`);
