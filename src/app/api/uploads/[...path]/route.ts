import { NextRequest, NextResponse } from "next/server";
import { apiRequireAdmin } from "@/lib/auth/guards";
import { handleError, AppError } from "@/lib/errors";
import { streamMedia } from "@/lib/media/storage";

export const runtime = "nodejs";
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  try {
    const { path } = await params;
    if (
      path.length !== 3 ||
      !/^[0-9]{4}-[0-9]{2}$/.test(path[1]) ||
      !/^[a-zA-Z0-9-]+\.(jpg|png|webp|mp4|webm|ogv|mp3|ogg|wav|m4a|aac|flac)$/.test(path[2])
    )
      throw new AppError("Lokasi upload tidak valid.", 400);
    const [kind] = path;
    if (kind !== "images") {
      if (!["video", "audio"].includes(kind)) throw new AppError("Lokasi upload tidak valid.", 400);
      await apiRequireAdmin();
    }
    const ext = path[2].split(".").pop();
    if (kind === "images" && !["jpg", "png", "webp"].includes(ext ?? ""))
      throw new AppError("Gambar tidak valid.", 400);
    const mime: Record<string, string> = {
      jpg: "image/jpeg",
      png: "image/png",
      webp: "image/webp",
      mp4: "video/mp4",
      webm: "video/webm",
      ogv: "video/ogg",
      mp3: "audio/mpeg",
      ogg: "audio/ogg",
      wav: "audio/wav",
      m4a: "audio/mp4",
      aac: "audio/aac",
      flac: "audio/flac",
    };
    return await streamMedia(
      `uploads/${path.join("/")}`,
      mime[ext ?? ""] ?? "application/octet-stream",
      request.headers.get("range"),
      "GET",
    );
  } catch (error) {
    return handleError(error);
  }
}
export async function HEAD(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const response = await GET(request, context);
  return new NextResponse(null, { status: response.status, headers: response.headers });
}
