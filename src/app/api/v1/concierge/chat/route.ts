import { NextRequest } from "next/server";
import {
  generateConciergeReply,
  parseConciergeRequest,
} from "@/lib/ai/concierge-reply";
import {
  apiBadRequest,
  apiOk,
  serializeJson,
  withOptionalBearerUser,
} from "@/lib/api/v1/helpers";
import {
  checkRateLimit,
  clientKeyFromRequest,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

/**
 * POST /api/v1/concierge/chat
 * Body: { message, locale?, history?, journey? }
 * Wraps Platform Concierge engine (rule + optional LLM + tools + journey memory).
 */
export async function POST(request: NextRequest) {
  const rl = checkRateLimit(clientKeyFromRequest(request, "concierge"), 30, 60_000);
  if (!rl.allowed) {
    return rateLimitResponse(rl.retryAfterSec);
  }

  return withOptionalBearerUser(request, async () => {
    const body: unknown = await request.json().catch(() => null);
    const parsed = parseConciergeRequest(body);
    if (!parsed) {
      return apiBadRequest("message is required (max 2000 characters)");
    }

    const reply = await generateConciergeReply(parsed);
    return apiOk(serializeJson(reply));
  });
}
