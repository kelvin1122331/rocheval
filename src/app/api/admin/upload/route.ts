import { NextRequest, NextResponse } from "next/server";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { assertSameOrigin, rateLimit, requestKey } from "@/lib/auth/security";
import { storeUpload } from "@/lib/admin/upload";
import { audit, requestIp } from "@/lib/admin/audit";
import { AppError, handleError } from "@/lib/errors";
import { env } from "@/config/env";

export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    rateLimit(requestKey(request, "upload"), 30);
    const size = Number(request.headers.get("content-length") ?? 0);
    if (
      size >
      Math.max(env.UPLOAD_MAX_IMAGE_MB, env.UPLOAD_MAX_VIDEO_MB, env.UPLOAD_MAX_AUDIO_MB) *
        1024 *
        1024 +
        1024 * 1024
    )
      throw new AppError("Ukuran upload melebihi batas.", 413);
    const form = await request.formData();
    const kind = form.get("kind");
    const file = form.get("file");
    if (typeof kind !== "string" || !["images", "video", "audio"].includes(kind))
      throw new AppError("Kategori upload tidak valid.");
    if (!file || typeof file === "string") throw new AppError("Pilih file yang akan diunggah.");
    const result = await storeUpload(file, kind);
    await audit(
      actor,
      "MEDIA_UPLOAD",
      "UPLOAD",
      result.key,
      { originalName: result.originalName, size: result.size, mimeType: result.mimeType },
      requestIp(request),
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
