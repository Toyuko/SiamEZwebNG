import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { ok, withStaffApi } from "@/lib/staff-api/http";
import { customerCreateSchema, parseBody } from "@/lib/staff-api/schemas";

const customerSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  preferredLocale: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

/** ?q= name, email or phone. Customers only. */
export async function GET(request: NextRequest) {
  return withStaffApi(request, async () => {
    const q = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100) ?? "";
    const digits = q.replace(/\D/g, "");
    const where: Prisma.UserWhereInput = { role: "customer", active: true };
    if (q) {
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        ...(digits.length >= 3 ? [{ phone: { contains: digits } }] : []),
      ];
    }
    const rows = await prisma.user.findMany({
      where,
      select: customerSelect,
      orderBy: q ? { name: "asc" } : { createdAt: "desc" },
      take: 30,
    });
    return ok(rows);
  });
}

/** Quick-add. Email is required and unique, as in the admin's "new client" form. */
export async function POST(request: NextRequest) {
  return withStaffApi(request, async () => {
    const body = await parseBody(request, customerCreateSchema);
    const existing = await prisma.user.findUnique({ where: { email: body.email }, select: customerSelect });
    if (existing) {
      return NextResponse.json(
        { success: false, error: "A customer with this email already exists", code: "email_taken", customer: existing },
        { status: 409 },
      );
    }
    const created = await prisma.user.create({
      data: { email: body.email, name: body.name, phone: body.phone, role: "customer" },
      select: customerSelect,
    });
    return ok(created, 201);
  });
}
