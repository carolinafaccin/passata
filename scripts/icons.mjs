// Draws the app icon (a tomato) and writes the PNG files.
// Run with: node scripts/icons.mjs
import { writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
const BG = hex('#1F2417'), TOMATO = hex('#D94701'), LIGHT = hex('#F5A078'), LEAF = hex('#CCD5C2');

// A tomato seen from the side, with a calyx of five sepals.
function color(x, y) {
  const u = x - 0.5, v = y - 0.345, r = Math.hypot(u, v), turn = Math.atan2(u, -v);
  const sepal = Math.cos(5 * turn) * 0.5 + 0.5;
  if (r < 0.035 + 0.135 * sepal ** 1.6) return LEAF;
  if (Math.hypot((x - 0.345) / 0.8, y - 0.52) < 0.034) return LIGHT;
  return (Math.abs(x - 0.5) / 0.315) ** 2.25 + (Math.abs(y - 0.55) / 0.265) ** 2.25 < 1 ? TOMATO : BG;
}
function png(size) {
  const S = 4, raw = Buffer.alloc(size * (size * 3 + 1));
  for (let j = 0, p = 0; j < size; j++) {
    raw[p++] = 0;
    for (let i = 0; i < size; i++) {
      const sum = [0, 0, 0];
      for (let a = 0; a < S * S; a++) color((i + ((a % S) + 0.5) / S) / size, (j + (Math.floor(a / S) + 0.5) / S) / size).forEach((c, k) => { sum[k] += c; });
      for (const c of sum) raw[p++] = Math.round(c / (S * S));
    }
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
for (const size of [180, 192, 512]) writeFileSync(new URL(`../public/icon-${size}.png`, import.meta.url), png(size));
