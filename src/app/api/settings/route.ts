import { NextResponse } from "next/server";
import { getPublicSettings } from "@/lib/admin/settings";
import { handleError } from "@/lib/errors";
export async function GET() {
  try {
    return NextResponse.json(await getPublicSettings());
  } catch (error) {
    return handleError(error);
  }
}
