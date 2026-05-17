import { writeFileSync, mkdirSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const parseRgba = (color) => {
  const match = color.match(
    /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)/,
  );
  if (!match) return { r: 5, g: 85, b: 200, a: 0.55 };
  return {
    r: Number(match[1]),
    g: Number(match[2]),
    b: Number(match[3]),
    a: match[4] !== undefined ? Number(match[4]) : 1,
  };
};

const mixRgba = (from, to, t) => ({
  r: Math.round(from.r + (to.r - from.r) * t),
  g: Math.round(from.g + (to.g - from.g) * t),
  b: Math.round(from.b + (to.b - from.b) * t),
  a: from.a + (to.a - from.a) * t,
});

const BACKGROUND_GRADIENT_STOPS = [
  { offset: 0, alpha: 0.2 },
  { offset: 0.2, alpha: 0.16 },
  { offset: 0.4, alpha: 0.12 },
  { offset: 0.6, alpha: 0.08 },
  { offset: 0.8, alpha: 0.06 },
  { offset: 1, alpha: 0.04 },
];

const buildBackgroundSvg = (width, height) => {
  const stops = BACKGROUND_GRADIENT_STOPS.map(
    ({ offset, alpha }) =>
      `<stop offset="${offset * 100}%" stop-color="rgba(101, 73, 244, ${alpha})"/>`,
  ).join("");
  return `<defs><linearGradient id="dot-field-bg-gradient" x1="0" y1="0" x2="0" y2="${height}" gradientUnits="userSpaceOnUse">${stops}</linearGradient></defs><rect width="${width}" height="${height}" fill="url(#dot-field-bg-gradient)"/>`;
};

const verticalOpacityFactor = (y, height, fadeStartRatio = 0.25) => {
  const fadeStart = height * fadeStartRatio;
  if (y <= fadeStart) return 1;
  const t = (y - fadeStart) / (height - fadeStart);
  return Math.max(0.04, 1 - t * t);
};

const buildSvg = ({
  width = 1920,
  height = 1080,
  dotRadius = 3,
  dotSpacing = 18,
  colorFrom = "rgba(5, 85, 200, 0.65)",
  colorTo = "rgba(5, 85, 200, 0.45)",
  fadeStartRatio = 0.25,
}) => {
  const from = parseRgba(colorFrom);
  const to = parseRgba(colorTo);
  const step = dotRadius + dotSpacing;
  const cols = Math.floor(width / step);
  const rows = Math.floor(height / step);
  const padX = (width % step) / 2;
  const padY = (height % step) / 2;
  const r = dotRadius / 2;
  const parts = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cx = padX + col * step + step / 2;
      const cy = padY + row * step + step / 2;
      const gradientT = Math.min(1, (cx / width + cy / height) * 0.5);
      const base = mixRgba(from, to, gradientT);
      const fade = verticalOpacityFactor(cy, height, fadeStartRatio);
      const alpha = (base.a * fade).toFixed(3);
      parts.push(
        `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r}" fill="rgba(${base.r},${base.g},${base.b},${alpha})"/>`,
      );
    }
  }

  const background = buildBackgroundSvg(width, height);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice">${background}${parts.join("")}</svg>`;
};

const publicDir = join(root, "public");
mkdirSync(publicDir, { recursive: true });

const svg = buildSvg({});
const outPath = join(publicDir, "dot-field-background.svg");
writeFileSync(outPath, svg, "utf8");
console.log(`Wrote ${outPath} (${svg.length} bytes)`);
