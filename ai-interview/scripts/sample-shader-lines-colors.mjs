/**
 * Regenerate shader line hex swatches from the same math as shader-lines.tsx.
 * Run: node scripts/sample-shader-lines-colors.mjs
 */

const lineWidth = 0.0008;

function fract(x) {
  return x - Math.floor(x);
}

function random(x) {
  return fract(Math.sin(x) * 1e4);
}

function sample(uv, t) {
  const color = [0, 0, 0];
  const len = Math.hypot(uv[0], uv[1]);
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 5; i++) {
      const f = fract(t - 0.01 * j + i * 0.01);
      color[j] += (lineWidth * (i * i)) / Math.abs(f - len);
    }
  }
  return [color[2], color[1], color[0]];
}

function toHex(r, g, b) {
  const c = (v) => Math.min(255, Math.max(0, Math.round(v * 255)));
  return `#${[r, g, b].map(c).map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

const buckets = { low: [], mid: [], high: [] };

for (let t = 0; t < 30; t += 0.1) {
  for (let x = -0.8; x <= 0.8; x += 0.02) {
    for (let y = -0.8; y <= 0.8; y += 0.02) {
      const tt = t * 0.06 + random(x) * 0.4;
      const [r, g, b] = sample([x, y], tt).map((v) => Math.min(1, v));
      const mag = r + g + b;
      if (mag < 0.05) continue;
      const entry = { r, g, b, mag };
      if (mag < 0.35) buckets.low.push(entry);
      else if (mag < 0.85) buckets.mid.push(entry);
      else buckets.high.push(entry);
    }
  }
}

function avgBucket(arr) {
  if (!arr.length) return "#000000";
  const slice = arr
    .sort((a, b) => a.mag - b.mag)
    .slice(Math.floor(arr.length * 0.5), Math.floor(arr.length * 0.5) + 200);
  const s = slice.reduce((a, p) => ({ r: a.r + p.r, g: a.g + p.g, b: a.b + p.b }), {
    r: 0,
    g: 0,
    b: 0,
  });
  return toHex(s.r / slice.length, s.g / slice.length, s.b / slice.length);
}

const mid = buckets.mid;
const maxC = { r: 0, g: 0, b: 0 };
for (const p of mid) {
  maxC.r = Math.max(maxC.r, p.r);
  maxC.g = Math.max(maxC.g, p.g);
  maxC.b = Math.max(maxC.b, p.b);
}

const palette = {
  bg: "#000000",
  glowDim: avgBucket(buckets.low),
  glowMid: avgBucket(buckets.mid),
  lineBright: avgBucket(buckets.high),
  lineHighlight: "#ffffff",
  accentCyan: toHex(0, maxC.g, maxC.b),
  accentMagenta: toHex(maxC.r, 0, maxC.b),
  accentWarm: toHex(maxC.r, maxC.g, 0),
};

console.log(JSON.stringify(palette, null, 2));
