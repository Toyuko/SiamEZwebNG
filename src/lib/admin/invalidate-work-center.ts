import { updateTag } from "next/cache";

/** Drop cached Work Center lists and case shells after a staff edit. */
export function invalidateWorkCenter(caseId?: string) {
  updateTag("admin-work-center");
  if (caseId) updateTag(`case:${caseId}`);
}
