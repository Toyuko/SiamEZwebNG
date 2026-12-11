import { bangkokDateInputValue, bangkokTimeInputValue } from "@/lib/jobs/intake";

/**
 * Turns the API's schedule fields into the Bangkok date/time parts the admin's
 * job-intake and reschedule functions take. `scheduledAt` (a UTC instant) wins over
 * `scheduledDate` + `scheduledTime`.
 */
export function bangkokScheduleParts(input: {
  scheduledAt?: string | null;
  scheduledDate?: string | null;
  scheduledTime?: string | null;
  timeTbd?: boolean;
}): { scheduledDate: string | null; scheduledTime: string | null; timeTbd: boolean } {
  const timeTbd = input.timeTbd === true;
  if (input.scheduledAt) {
    const at = new Date(input.scheduledAt);
    return {
      scheduledDate: bangkokDateInputValue(at),
      scheduledTime: timeTbd ? null : bangkokTimeInputValue(at),
      timeTbd,
    };
  }
  return {
    scheduledDate: input.scheduledDate ?? null,
    scheduledTime: timeTbd ? null : input.scheduledTime ?? null,
    timeTbd,
  };
}
