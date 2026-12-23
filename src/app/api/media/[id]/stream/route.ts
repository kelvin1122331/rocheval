import { NextRequest } from "next/server";
import { getAsset, checkMediaAccess } from "@/lib/media/access";
import { streamMedia } from "@/lib/media/storage";
import { handleError } from "@/lib/errors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
async function stream(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const episode = request.nextUrl.searchParams.get("episode");
    const { media, asset } = await getAsset(id, episode);
    await checkMediaAccess(media);
    return await streamMedia(
      asset.objectKey,
      asset.mimeType,
      request.headers.get("range"),
      request.method,
    );
  } catch (error) {
    return handleError(error);
  }
}
export { stream as GET, stream as HEAD };
