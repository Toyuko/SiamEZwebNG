import type { WorkCenterItem } from "@/data-access/work-center";
import type { WorkCenterTab } from "@/lib/admin/work-center";

export type WorkCenterListResponse = {
  items: WorkCenterItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  tab: WorkCenterTab;
};

const cache = new Map<string, { at: number; data: WorkCenterListResponse }>();

export function readWorkListCache(key: string, maxAgeMs: number) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > maxAgeMs) {
    cache.delete(key);
    return null;
  }
  return hit;
}

export function writeWorkListCache(key: string, data: WorkCenterListResponse) {
  cache.set(key, { at: Date.now(), data });
  if (cache.size > 24) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
}

export function invalidateWorkListCache() {
  cache.clear();
}
