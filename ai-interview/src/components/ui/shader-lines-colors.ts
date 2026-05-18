/**
 * Hex palette sampled from the Shader Lines fragment shader
 * (see scripts/sample-shader-lines-colors.mjs to regenerate).
 */
export const SHADER_LINES_COLORS = {
  bg: "#000000",
  glowDim: "#0f0f0f",
  glowMid: "#2a2a2b",
  lineBright: "#9c95a5",
  lineHighlight: "#ffffff",
  accentCyan: "#005aac",
  accentMagenta: "#cb00ac",
  accentWarm: "#cb5a00",
} as const;

export const SHADER_LINES_CSS_VARS = {
  bg: "--shader-bg",
  glowDim: "--shader-glow-dim",
  glowMid: "--shader-glow-mid",
  lineBright: "--shader-line-bright",
  lineHighlight: "--shader-line-highlight",
  accentCyan: "--shader-accent-cyan",
  accentMagenta: "--shader-accent-magenta",
  accentWarm: "--shader-accent-warm",
} as const;
