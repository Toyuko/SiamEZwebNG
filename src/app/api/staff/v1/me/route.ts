import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { ok, withStaffApi } from "@/lib/staff-api/http";

export async function GET(request: NextRequest) {
  return withStaffApi(request, async (actor) => {
    const user = await prisma.user.findUnique({
      where: { id: actor.userId },
      select: { id: true, email: true, name: true, phone: true, role: true },
    });
    return ok(user);
  });
}
