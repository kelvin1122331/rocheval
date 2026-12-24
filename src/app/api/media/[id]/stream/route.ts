import { NextRequest } from "next/server";
import { getAsset, checkMediaAccess } from "@/lib/media/access";
import { streamMedia } from "@/lib/media/storage";
import { handleError } from "@/lib/errors";
import { ACCESS_RULES } from "@/config/access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
async function stream(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const episode = request.nextUrl.searchParams.get("episode");
    const { media, asset, episode: selected } = await getAsset(id, episode);
    const access = await checkMediaAccess(media, selected);
    return await streamMedia(
      asset.objectKey,
      asset.mimeType,
      request.headers.get("range"),
      request.method,
      {
        previewSeconds: access.previewSeconds
          ? access.previewSeconds + ACCESS_RULES.previewStreamHeadroomSeconds
          : null,
        duration: asset.duration,
      },
    );
  } catch (error) {
    return handleError(error);
  }
}
export { stream as GET, stream as HEAD };
