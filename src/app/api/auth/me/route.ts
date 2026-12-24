import { NextResponse } from "next/server";
import { getCurrentUser, publicUser } from "@/lib/auth/session";
import { handleError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await getCurrentUser();
    return NextResponse.json({ user: user ? publicUser(user) : null });
  } catch (error) {
    return handleError(error);
  }
}
