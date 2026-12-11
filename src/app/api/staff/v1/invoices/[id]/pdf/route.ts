import { NextRequest, NextResponse } from "next/server";
import { renderInvoicePdf } from "@/lib/invoices/render-pdf";
import { fail, withStaffApi } from "@/lib/staff-api/http";

type Ctx = { params: Promise<{ id: string }> };

/** The same PDF the admin downloads, for sharing from the app. */
export async function GET(request: NextRequest, context: Ctx) {
  return withStaffApi(request, async () => {
    const { id } = await context.params;
    const rendered = await renderInvoicePdf(id);
    if (!rendered) return fail("Invoice not found", 404);
    return new NextResponse(new Uint8Array(rendered.content), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${rendered.filename}"`,
        "Cache-Control": "no-store",
      },
    });
  });
}
