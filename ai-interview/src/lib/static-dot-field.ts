import { buildVerticalBackgroundGradientSvg } from "@/lib/dot-field-background-gradient";

export type StaticDotFieldOptions = {
  width?: number;
  height?: number;
  dotRadius?: number;
  dotSpacing?: number;
  colorFrom?: string;
  colorTo?: string;
  fadeStartRatio?: number;
};

type RgbaColor = { r: number; g: number; b: number; a: number };

const parseRgba = (color: string): RgbaColor => {
  const match = color.match(
    /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)/,
  );
  if (!match) {
    return { r: 5, g: 85, b: 200, a: 0.55 };
  }
  return {
    r: Number(match[1]),
    g: Number(match[2]),
    b: Number(match[3]),
    a: match[4] !== undefined ? Number(match[4]) : 1,
  };
};

const mixRgba = (from: RgbaColor, to: RgbaColor, t: number): RgbaColor => ({
  r: Math.round(from.r + (to.r - from.r) * t),
  g: Math.round(from.g + (to.g - from.g) * t),
  b: Math.round(from.b + (to.b - from.b) * t),
  a: from.a + (to.a - from.a) * t,
});

export const verticalOpacityFactor = (
  y: number,
  height: number,
  fadeStartRatio = 0.25,
): number => {
  const fadeStart = height * fadeStartRatio;
  if (y <= fadeStart) return 1;
  const t = (y - fadeStart) / (height - fadeStart);
  const eased = t * t;
  return Math.max(0.04, 1 - eased);
};

export type StaticDot = {
  cx: number;
  cy: number;
  r: number;
  fill: string;
};

export const buildStaticDots = ({
  width = 1920,
  height = 1080,
  dotRadius = 3,
  dotSpacing = 18,
  colorFrom = "rgba(5, 85, 200, 0.65)",
  colorTo = "rgba(5, 85, 200, 0.45)",
  fadeStartRatio = 0.25,
}: StaticDotFieldOptions = {}): StaticDot[] => {
  const from = parseRgba(colorFrom);
  const to = parseRgba(colorTo);
  const step = dotRadius + dotSpacing;
  const cols = Math.floor(width / step);
  const rows = Math.floor(height / step);
  const padX = (width % step) / 2;
  const padY = (height % step) / 2;
  const r = dotRadius / 2;
  const dots: StaticDot[] = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const cx = padX + col * step + step / 2;
      const cy = padY + row * step + step / 2;
      const gradientT = Math.min(1, (cx / width + cy / height) * 0.5);
      const base = mixRgba(from, to, gradientT);
      const fade = verticalOpacityFactor(cy, height, fadeStartRatio);
      const alpha = base.a * fade;
      dots.push({
        cx,
        cy,
        r,
        fill: `rgba(${base.r},${base.g},${base.b},${alpha.toFixed(3)})`,
      });
    }
  }

  return dots;
};

export const buildStaticDotFieldSvg = (
  options: StaticDotFieldOptions = {},
): string => {
  const width = options.width ?? 1920;
  const height = options.height ?? 1080;
  const dots = buildStaticDots({ ...options, width, height });
  const gradientId = "dot-field-bg-gradient";

  const circles = dots
    .map((d) => `<circle cx="${d.cx.toFixed(2)}" cy="${d.cy.toFixed(2)}" r="${d.r}" fill="${d.fill}"/>`)
    .join("");

  const background = buildVerticalBackgroundGradientSvg(
    gradientId,
    width,
    height,
  );

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">${background}${circles}</svg>`;
};

/** Default options matching the home page DotField. */
export const DEFAULT_STATIC_DOT_FIELD: StaticDotFieldOptions = {
  width: 1920,
  height: 1080,
  dotRadius: 3,
  dotSpacing: 18,
  colorFrom: "rgba(5, 85, 200, 0.65)",
  colorTo: "rgba(5, 85, 200, 0.45)",
  fadeStartRatio: 0.25,
};

export const STATIC_DOT_FIELD_ASSET_PATH = "/dot-field-background.svg";
