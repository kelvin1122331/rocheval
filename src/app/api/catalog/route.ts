import { NextRequest, NextResponse } from "next/server";
import { listCatalog } from "@/lib/catalog";
import { handleError } from "@/lib/errors";

export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  try {
    const p = request.nextUrl.searchParams;
    const items = await listCatalog({
      type: p.get("type") ?? undefined,
      query: p.get("q") ?? undefined,
      genre: p.get("genre") ?? undefined,
      sort: p.get("sort") ?? undefined,
      limit: p.has("limit") ? Math.min(100, Math.max(1, Number(p.get("limit")) || 12)) : undefined,
    });
    return NextResponse.json({ items });
  } catch (error) {
    return handleError(error);
  }
}
