// Cutest Cat Picture Showdown — entry program.
// Draws a cute orange kitten curled in a cardboard box with a yarn ball,
// pixel by pixel, and writes it as a 1024x1024 PNG to /output/entry.png.
// Node 22, standard library only. No network, no randomness, deterministic.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const W = 1024;
const H = 1024;
const buf = Buffer.alloc(W * H * 3);

function idx(x, y) {
  return (y * W + x) * 3;
}

function setPx(x, y, r, g, b) {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = idx(x, y);
  buf[i] = r;
  buf[i + 1] = g;
  buf[i + 2] = b;
}

function blendPx(x, y, r, g, b, a) {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const i = idx(x, y);
  const inv = 255 - a;
  buf[i] = Math.round((r * a + buf[i] * inv) / 255);
  buf[i + 1] = Math.round((g * a + buf[i + 1] * inv) / 255);
  buf[i + 2] = Math.round((b * a + buf[i + 2] * inv) / 255);
}

function fillRect(x0, y0, x1, y1, c) {
  for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
      setPx(x, y, c[0], c[1], c[2]);
    }
  }
}

function fillEllipse(cx, cy, rx, ry, c) {
  for (let y = Math.max(0, cy - ry); y <= Math.min(H - 1, cy + ry); y++) {
    for (let x = Math.max(0, cx - rx); x <= Math.min(W - 1, cx + rx); x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) setPx(x, y, c[0], c[1], c[2]);
    }
  }
}

function fillCircle(cx, cy, r, c) {
  fillEllipse(cx, cy, r, r, c);
}

function fillTriangle(x0, y0, x1, y1, x2, y2, c) {
  const minX = Math.max(0, Math.min(x0, x1, x2));
  const maxX = Math.min(W - 1, Math.max(x0, x1, x2));
  const minY = Math.max(0, Math.min(y0, y1, y2));
  const maxY = Math.min(H - 1, Math.max(y0, y1, y2));
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  if (d === 0) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / d;
      const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / d;
      const cc = 1 - a - b;
      if (a >= 0 && b >= 0 && cc >= 0) setPx(x, y, c[0], c[1], c[2]);
    }
  }
}

function drawLine(x0, y0, x1, y1, w, c) {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.max(1, Math.ceil(Math.sqrt(dx * dx + dy * dy)));
  const r = Math.max(1, Math.floor(w / 2));
  for (let i = 0; i <= len; i++) {
    const t = i / len;
    const x = Math.round(x0 + dx * t);
    const y = Math.round(y0 + dy * t);
    fillCircle(x, y, r, c);
  }
}

// Deterministic hash in [0, 1) for a pixel coordinate (no Math.random).
function hash01(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  h = (h ^ (h >> 16)) >>> 0;
  return h / 4294967296;
}

// ---- PNG encoder (truecolour RGB, filter 0 on row 0, Up filter after) ----
const crcTable = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c >>> 0;
}
function crc32(data) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}
function encodePNG() {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    const rowStart = y * (1 + W * 3);
    if (y === 0) {
      raw[rowStart] = 0;
      buf.copy(raw, rowStart + 1, 0, W * 3);
    } else {
      raw[rowStart] = 2;
      const prev = (y - 1) * W * 3;
      const cur = y * W * 3;
      for (let i = 0; i < W * 3; i++) {
        raw[rowStart + 1 + i] = (buf[cur + i] - buf[prev + i]) & 0xff;
      }
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

function outputDir() {
  if (process.env.MAKEFUN_OUTPUT_DIR) return process.env.MAKEFUN_OUTPUT_DIR;
  if (process.env.MAKEFUN_BOT_DIR) return path.join(process.env.MAKEFUN_BOT_DIR, "output");
  return "/output";
}

// ---- palette ----
const CREAM_TOP = [253, 238, 220];
const CREAM_BOT = [246, 214, 178];
const SUN = [255, 224, 150];
const FLOOR = [232, 183, 130];
const FLOOR_DARK = [214, 164, 110];
const RUG = [250, 205, 205];
const BOX_OUT = [198, 139, 78];
const BOX_DARK = [178, 118, 58];
const BOX_IN = [138, 90, 44];
const FUR = [245, 165, 92];
const FUR_LIGHT = [251, 217, 168];
const FUR_DARK = [217, 126, 43];
const PINK = [244, 150, 160];
const YARN = [232, 93, 117];
const YARN_DARK = [200, 60, 85];

function drawScene() {
  // Warm vertical gradient background.
  for (let y = 0; y < H; y++) {
    const t = y / (H - 1);
    const r = Math.round(CREAM_TOP[0] + (CREAM_BOT[0] - CREAM_TOP[0]) * t);
    const g = Math.round(CREAM_TOP[1] + (CREAM_BOT[1] - CREAM_TOP[1]) * t);
    const b = Math.round(CREAM_TOP[2] + (CREAM_BOT[2] - CREAM_TOP[2]) * t);
    fillRect(0, y, W, y + 1, [r, g, b]);
  }
  // Soft sun glow, top right.
  for (let y = 40; y < 420; y++) {
    for (let x = 640; x < 1024; x++) {
      const dx = (x - 860) / 260;
      const dy = (y - 200) / 220;
      const d = dx * dx + dy * dy;
      if (d < 1) {
        const a = Math.round(70 * (1 - d));
        blendPx(x, y, SUN[0], SUN[1], SUN[2], a);
      }
    }
  }
  // Window light: pale rounded window top-left.
  fillRect(70, 90, 330, 380, [255, 246, 224]);
  fillRect(82, 102, 318, 368, [255, 252, 240]);
  fillRect(196, 102, 204, 368, [255, 246, 224]);
  fillRect(82, 230, 318, 238, [255, 246, 224]);
  // Wooden floor from y=700.
  fillRect(0, 700, W, H, FLOOR);
  for (let y = 700; y < H; y += 64) drawLine(0, y, W, y, 3, FLOOR_DARK);
  drawLine(300, 700, 300, H, 3, FLOOR_DARK);
  drawLine(700, 700, 700, H, 3, FLOOR_DARK);
  // Soft round rug under the box.
  fillEllipse(512, 880, 380, 90, RUG);
  fillEllipse(512, 880, 330, 70, [252, 220, 218]);
  // Cardboard box: back inner wall (dark opening) behind the kitten.
  fillRect(252, 600, 772, 740, BOX_IN);
  // Open flaps sticking out left and right.
  fillTriangle(252, 600, 150, 560, 150, 700, BOX_DARK);
  fillTriangle(772, 600, 874, 560, 874, 700, BOX_DARK);
  // Soft shadow under the box.
  fillEllipse(512, 930, 300, 34, [120, 70, 40]);

  // Tail curling up over the right side of the box (smooth hook shape).
  const tailPts = [[690, 712, 20], [740, 690, 20], [790, 660, 19], [818, 610, 18], [820, 555, 17], [800, 505, 15], [762, 482, 13], [730, 486, 11]];
  for (let i = 0; i < tailPts.length - 1; i++) {
    const a = tailPts[i];
    const b = tailPts[i + 1];
    const steps = 12;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = Math.round(a[0] + (b[0] - a[0]) * t);
      const y = Math.round(a[1] + (b[1] - a[1]) * t);
      const r = Math.round(a[2] + (b[2] - a[2]) * t);
      fillCircle(x, y, r, FUR);
    }
  }
  drawLine(798, 636, 830, 622, 8, FUR_DARK);
  drawLine(812, 566, 832, 542, 8, FUR_DARK);
  drawLine(776, 492, 756, 470, 7, FUR_DARK);
  // Kitten body curled in the box.
  fillEllipse(500, 690, 205, 118, FUR);
  fillEllipse(500, 720, 150, 80, FUR_LIGHT);
  // Tabby stripes on the body.
  drawLine(330, 660, 380, 720, 14, FUR_DARK);
  drawLine(390, 640, 430, 710, 14, FUR_DARK);
  drawLine(620, 640, 660, 710, 14, FUR_DARK);
  drawLine(670, 660, 700, 720, 14, FUR_DARK);
  // Ears (behind the head).
  fillTriangle(352, 470, 392, 330, 470, 440, FUR);
  fillTriangle(672, 470, 632, 330, 554, 440, FUR);
  fillTriangle(384, 448, 404, 372, 448, 428, PINK);
  fillTriangle(640, 448, 620, 372, 576, 428, PINK);
  // Head.
  fillCircle(512, 560, 158, FUR);
  fillEllipse(512, 640, 110, 70, FUR_LIGHT);
  // Forehead stripes.
  drawLine(460, 420, 470, 470, 12, FUR_DARK);
  drawLine(512, 412, 512, 462, 12, FUR_DARK);
  drawLine(564, 420, 554, 470, 12, FUR_DARK);
  // Cheek blush.
  fillEllipse(392, 620, 34, 20, [250, 170, 165]);
  fillEllipse(632, 620, 34, 20, [250, 170, 165]);
  // Big round eyes: white, amber iris, dark pupil, sparkle.
  fillCircle(440, 545, 40, [255, 255, 255]);
  fillCircle(584, 545, 40, [255, 255, 255]);
  fillCircle(440, 545, 24, [201, 138, 46]);
  fillCircle(584, 545, 24, [201, 138, 46]);
  fillCircle(440, 548, 12, [40, 26, 18]);
  fillCircle(584, 548, 12, [40, 26, 18]);
  fillCircle(432, 536, 7, [255, 255, 255]);
  fillCircle(576, 536, 7, [255, 255, 255]);
  // Pink nose + mouth.
  fillTriangle(488, 606, 536, 606, 512, 628, [236, 110, 130]);
  drawLine(512, 628, 512, 646, 5, [160, 90, 70]);
  // Little wavy smile.
  drawLine(488, 650, 500, 662, 5, [160, 90, 70]);
  drawLine(500, 662, 512, 650, 5, [160, 90, 70]);
  drawLine(512, 650, 524, 662, 5, [160, 90, 70]);
  drawLine(524, 662, 536, 650, 5, [160, 90, 70]);
  // Whiskers.
  drawLine(380, 600, 300, 580, 3, [120, 90, 70]);
  drawLine(382, 622, 306, 622, 3, [120, 90, 70]);
  drawLine(380, 644, 308, 664, 3, [120, 90, 70]);
  drawLine(644, 600, 724, 580, 3, [120, 90, 70]);
  drawLine(642, 622, 718, 622, 3, [120, 90, 70]);
  drawLine(644, 644, 716, 664, 3, [120, 90, 70]);
  // Box front face (kitten sits behind it, paws draped over the rim).
  fillRect(232, 700, 792, 920, BOX_OUT);
  drawLine(232, 700, 792, 700, 6, BOX_DARK);
  drawLine(232, 700, 232, 920, 4, BOX_DARK);
  drawLine(792, 700, 792, 920, 4, BOX_DARK);
  // Tape strip down the front.
  fillRect(496, 700, 528, 920, [222, 168, 104]);
  // Little paws over the rim.
  fillEllipse(400, 716, 52, 30, FUR);
  fillEllipse(624, 716, 52, 30, FUR);
  fillEllipse(400, 716, 34, 18, FUR_LIGHT);
  fillEllipse(624, 716, 34, 18, FUR_LIGHT);
  drawLine(388, 700, 388, 730, 3, FUR_DARK);
  drawLine(612, 700, 612, 730, 3, FUR_DARK);

  // Yarn ball beside the box, with a loose string to the kitten's paw.
  fillCircle(852, 862, 58, YARN);
  fillCircle(852, 862, 46, [240, 120, 140]);
  drawLine(806, 830, 890, 890, 5, YARN_DARK);
  drawLine(810, 890, 894, 832, 5, YARN_DARK);
  drawLine(800, 862, 904, 862, 5, YARN_DARK);
  drawLine(852, 806, 852, 918, 4, YARN_DARK);
  drawLine(624, 730, 720, 800, 4, YARN_DARK);
  drawLine(720, 800, 800, 840, 4, YARN_DARK);
  // Little hearts floating above the kitten.
  const hearts = [[330, 300, 22], [700, 290, 18], [760, 380, 14]];
  for (const h of hearts) {
    fillCircle(h[0] - h[2] / 2, h[1], h[2] / 2, [240, 120, 140]);
    fillCircle(h[0] + h[2] / 2, h[1], h[2] / 2, [240, 120, 140]);
    fillTriangle(h[0] - h[2], h[1] + 2, h[0] + h[2], h[1] + 2, h[0], h[1] + h[2] * 1.2, [240, 120, 140]);
  }
  // Deterministic fur speckle on the head and body for softness.
  for (let y = 410; y < 720; y++) {
    for (let x = 360; x < 665; x++) {
      const dx = (x - 512) / 158;
      const dy = (y - 560) / 158;
      if (dx * dx + dy * dy > 1) continue;
      const n = hash01(x, y);
      if (n < 0.02) blendPx(x, y, 217, 126, 43, 90);
      else if (n > 0.985) blendPx(x, y, 255, 230, 190, 90);
    }
  }
}

function main() {
  drawScene();
  const png = encodePNG();
  const dir = outputDir();
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "entry.png"), png);
  console.log("wrote " + path.join(dir, "entry.png") + " (" + png.length + " bytes)");
}

main();
