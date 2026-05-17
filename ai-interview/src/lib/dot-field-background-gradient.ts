/** Shared vertical purple wash behind dot grids (DotField + static SVG). */
export const DOT_FIELD_BACKGROUND_GRADIENT_STOPS: Array<{
  offset: number;
  alpha: number;
}> = [
  { offset: 0, alpha: 0.2 },
  { offset: 0.2, alpha: 0.16 },
  { offset: 0.4, alpha: 0.12 },
  { offset: 0.6, alpha: 0.08 },
  { offset: 0.8, alpha: 0.06 },
  { offset: 1, alpha: 0.04 },
];

const GRADIENT_RGB = "101, 73, 244";

export const paintVerticalBackgroundGradient = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
) => {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  for (const { offset, alpha } of DOT_FIELD_BACKGROUND_GRADIENT_STOPS) {
    grad.addColorStop(offset, `rgba(${GRADIENT_RGB}, ${alpha})`);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
};

export const buildVerticalBackgroundGradientSvg = (
  gradientId: string,
  width: number,
  height: number,
) => {
  const stops = DOT_FIELD_BACKGROUND_GRADIENT_STOPS.map(
    ({ offset, alpha }) =>
      `<stop offset="${offset * 100}%" stop-color="rgba(${GRADIENT_RGB}, ${alpha})"/>`,
  ).join("");

  return `<defs><linearGradient id="${gradientId}" x1="0" y1="0" x2="0" y2="${height}" gradientUnits="userSpaceOnUse">${stops}</linearGradient></defs><rect width="${width}" height="${height}" fill="url(#${gradientId})"/>`;
};
