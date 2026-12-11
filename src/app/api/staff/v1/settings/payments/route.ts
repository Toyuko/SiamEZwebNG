import { NextRequest } from "next/server";
import { getPaymentSettings } from "@/lib/payment-settings";
import { ok, withStaffApi } from "@/lib/staff-api/http";
import { serializePaymentSettings } from "@/lib/staff-api/serializers";

export async function GET(request: NextRequest) {
  return withStaffApi(request, async () => {
    const settings = await getPaymentSettings();
    return ok(serializePaymentSettings(settings));
  });
}
