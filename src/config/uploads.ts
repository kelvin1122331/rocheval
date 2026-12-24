// Defaults mirror UPLOAD_MAX_*_MB on the server. Keep both in sync when the
// environment changes so the admin form validates files before uploading.
export const uploadLimits = { images: 10, video: 1024, audio: 100 } as const;
export type UploadKind = keyof typeof uploadLimits;

export const uploadAccept: Record<UploadKind, string> = {
  images: "image/jpeg,image/png,image/webp",
  video: "video/mp4,video/webm,video/ogg",
  audio: "audio/mpeg,audio/ogg,audio/wav,audio/mp4,audio/aac,audio/flac",
};

export const uploadHints: Record<UploadKind, string> = {
  images: "JPG, PNG, WebP · maksimal 10 MB",
  video: "MP4, WebM, Ogg · maksimal 1 GB",
  audio: "MP3, Ogg, WAV, M4A, AAC, FLAC · maksimal 100 MB",
};

export const uploadExtensions: Record<UploadKind, string[]> = {
  images: ["jpg", "jpeg", "png", "webp"],
  video: ["mp4", "webm", "ogv"],
  audio: ["mp3", "ogg", "wav", "m4a", "aac", "flac"],
};

export function formatBytes(bytes: number) {
  if (!bytes) return "0 KB";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}
