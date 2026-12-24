import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

// Original procedural animation and synthesized instrumental tones; no external media is used.
const fallback = resolve("node_modules/@ffmpeg-installer/ffmpeg/ffmpeg");
const ffmpeg = process.env.FFMPEG_PATH || (existsSync(fallback) ? fallback : "ffmpeg");
const out = resolve("media/demo");
mkdirSync(out, { recursive: true });
function run(args) {
  const result = spawnSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", ...args], {
    stdio: "inherit",
  });
  if (result.error) throw new Error("FFmpeg tidak ditemukan. Instal ffmpeg atau set FFMPEG_PATH.");
  if (result.status !== 0) throw new Error(`FFmpeg gagal (${result.status}).`);
}
const font = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf";
const text = existsSync(font)
  ? `,drawtext=fontfile=${font}:text='KoiStream  /  ORIGINAL DEMO':fontcolor=white:fontsize=21:x=(w-text_w)/2:y=h-62`
  : "";
for (const [name, color, label, seconds] of [
  ["drama", "0x181923", "DRAMA", 12],
  ["film", "0x141f24", "FILM", 75],
]) {
  const title = existsSync(font)
    ? `,drawtext=fontfile=${font}:text='${label}  /  01':fontcolor=0xf47768:fontsize=32:x=(w-text_w)/2:y=76`
    : "";
  run([
    "-f",
    "lavfi",
    "-i",
    `color=c=${color}:s=640x360:r=20:d=${seconds}`,
    "-f",
    "lavfi",
    "-i",
    `sine=frequency=220:sample_rate=44100:duration=${seconds}`,
    "-vf",
    `drawbox=x=65:y=145:w=510:h=3:color=0xf47768:t=fill,drawbox=x=65:y=145:w='510*t/${seconds}':h=3:color=0xffffff:t=fill,fade=t=in:st=0:d=1,fade=t=out:st=${seconds - 1}:d=1${title}${text}`,
    "-af",
    `volume=0.05,afade=t=in:st=0:d=1,afade=t=out:st=${seconds - 1}:d=1`,
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "27",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "64k",
    "-movflags",
    "+faststart",
    "-shortest",
    resolve(out, `${name}.mp4`),
  ]);
}
for (const [name, base] of [
  ["dusk", 220],
  ["jazz", 196],
  ["focus", 174.61],
  ["golden", 261.63],
]) {
  const expression = `0.12*(sin(2*PI*${base}*t)+0.5*sin(2*PI*${base * 1.5}*t)+0.2*sin(2*PI*${base * 2}*t))*(0.7+0.3*sin(2*PI*0.35*t))`;
  run([
    "-f",
    "lavfi",
    "-i",
    `aevalsrc=${expression}:s=44100:d=18`,
    "-af",
    "afade=t=in:st=0:d=2,afade=t=out:st=15:d=3",
    "-c:a",
    "libmp3lame",
    "-b:a",
    "96k",
    resolve(out, `${name}.mp3`),
  ]);
}
console.log("Media orisinal demo tersedia di media/demo (dua MP4 dan empat MP3).");
