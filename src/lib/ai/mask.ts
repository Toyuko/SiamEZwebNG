/**
 * Mask passport / national-ID / long account-like numbers before text leaves the
 * server (WhatsApp pre-fills) or is logged. Booking references (SE-2026-00012),
 * prices and dates are kept.
 */
export function maskSensitiveNumbers(text: string): string {
  return text
    .replace(/\b[A-Z]{1,2}\d{6,9}\b/gi, "[ID hidden]") // passport-like
    .replace(/\b\d(?:[\s-]?\d){12}\b/g, "[ID hidden]") // Thai ID (13 digits)
    .replace(/\b\d{9,}\b/g, "[number hidden]");
}
