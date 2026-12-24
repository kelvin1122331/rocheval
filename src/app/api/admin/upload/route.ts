import { NextRequest, NextResponse } from "next/server";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { assertSameOrigin, rateLimit, requestKey } from "@/lib/auth/security";
import { storeUpload, storeUploadStream, uploadLimitMb } from "@/lib/admin/upload";
import { audit, requestIp } from "@/lib/admin/audit";
import { AppError, handleError } from "@/lib/errors";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await apiRequireAdmin();
    rateLimit(requestKey(request, "upload"), 120);
    const multipart = (request.headers.get("content-type") ?? "").startsWith("multipart/form-data");
    const declaredKind = multipart ? null : request.nextUrl.searchParams.get("kind");
    if (declaredKind) {
      const limit = uploadLimitMb(declaredKind) * 1024 * 1024;
      const size = Number(request.headers.get("content-length") ?? 0);
      if (size > limit) throw new AppError("Ukuran upload melebihi batas.", 413);
    }
    let result;
    if (multipart) {
      const form = await request.formData();
      const kind = form.get("kind");
      const file = form.get("file");
      if (typeof kind !== "string" || !["images", "video", "audio"].includes(kind))
        throw new AppError("Kategori upload tidak valid.");
      if (!file || typeof file === "string") throw new AppError("Pilih file yang akan diunggah.");
      result = await storeUpload(file, kind);
    } else {
      const params = request.nextUrl.searchParams;
      const kind = params.get("kind");
      if (!kind) throw new AppError("Kategori upload tidak valid.");
      result = await storeUploadStream(request.body, {
        kind,
        mimeType: params.get("type"),
        originalName: params.get("name"),
      });
    }
    await audit(
      actor,
      "MEDIA_UPLOAD",
      "UPLOAD",
      result.key,
      {
        originalName: result.originalName,
        size: result.size,
        mimeType: result.mimeType,
        duration: result.duration,
      },
      requestIp(request),
    );
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
