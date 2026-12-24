import { open, stat } from "node:fs/promises";
import { extname } from "node:path";

const mimeByExtension: Record<string, string> = {
  ".mp4": "video/mp4",
  ".m4a": "audio/mp4",
  ".mp3": "audio/mpeg",
};

function mp4Duration(moov: Buffer, start: number) {
  let offset = start;
  while (offset + 8 <= moov.length) {
    const size = moov.readUInt32BE(offset);
    const type = moov.toString("ascii", offset + 4, offset + 8);
    if (size < 8) break;
    if (type === "mvhd" && offset + 40 <= moov.length) {
      const version = moov[offset + 8];
      if (version === 1) {
        const timescale = moov.readUInt32BE(offset + 28);
        const duration = Number(moov.readBigUInt64BE(offset + 32));
        if (timescale > 0 && duration > 0) return Math.round(duration / timescale);
      } else {
        const timescale = moov.readUInt32BE(offset + 20);
        const duration = moov.readUInt32BE(offset + 24);
        if (timescale > 0 && duration > 0) return Math.round(duration / timescale);
      }
    }
    offset += size;
  }
  return null;
}

async function readMp4Duration(path: string) {
  const handle = await open(path, "r");
  try {
    const { size } = await handle.stat();
    let offset = 0;
    const header = Buffer.alloc(16);
    while (offset + 8 <= size) {
      const { bytesRead } = await handle.read(header, 0, 16, offset);
      if (bytesRead < 8) break;
      let boxSize = header.readUInt32BE(0);
      const type = header.toString("ascii", 4, 8);
      let headerSize = 8;
      if (boxSize === 1) {
        if (bytesRead < 16) break;
        boxSize = Number(header.readBigUInt64BE(8));
        headerSize = 16;
      } else if (boxSize === 0) boxSize = size - offset;
      if (!Number.isFinite(boxSize) || boxSize < headerSize) break;
      if (type === "moov") {
        const length = Math.min(boxSize, 16 * 1024 * 1024);
        const moov = Buffer.alloc(length);
        await handle.read(moov, 0, length, offset);
        const duration = mp4Duration(moov, headerSize);
        if (duration) return duration;
      }
      offset += boxSize;
    }
  } finally {
    await handle.close();
  }
  return null;
}

const mp3Bitrates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];

async function readMp3Duration(path: string) {
  const { size } = await stat(path);
  const handle = await open(path, "r");
  try {
    const prefix = Buffer.alloc(10);
    await handle.read(prefix, 0, 10, 0);
    let offset = 0;
    if (prefix.toString("ascii", 0, 3) === "ID3") {
      const tagSize =
        ((prefix[6] & 0x7f) << 21) |
        ((prefix[7] & 0x7f) << 14) |
        ((prefix[8] & 0x7f) << 7) |
        (prefix[9] & 0x7f);
      offset = 10 + tagSize;
    }
    const header = Buffer.alloc(4);
    await handle.read(header, 0, 4, offset);
    const version = (header[1] >> 3) & 3;
    const layer = (header[1] >> 1) & 3;
    const bitrateIndex = header[2] >> 4;
    if (layer !== 1 || bitrateIndex === 0 || bitrateIndex === 15) return null;
    const bitrate = mp3Bitrates[bitrateIndex] ?? 0;
    if (!bitrate) return null;
    const kilobits = version === 3 ? bitrate : bitrate / 2;
    if (kilobits <= 0) return null;
    return Math.round(((size - offset) * 8) / (kilobits * 1000));
  } finally {
    await handle.close();
  }
}

/** Reads the duration (seconds) of a local MP4/M4A or MP3 file without external tools. */
export async function probeFileDuration(path: string, mimeType?: string | null) {
  const mime = mimeType ?? mimeByExtension[extname(path).toLowerCase()] ?? "";
  if (mime === "video/mp4" || mime === "audio/mp4") return readMp4Duration(path);
  if (mime === "audio/mpeg") return readMp3Duration(path);
  return null;
}
