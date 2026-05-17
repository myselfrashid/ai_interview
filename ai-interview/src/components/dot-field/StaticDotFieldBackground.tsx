import {
  buildStaticDotFieldSvg,
  DEFAULT_STATIC_DOT_FIELD,
  STATIC_DOT_FIELD_ASSET_PATH,
  type StaticDotFieldOptions,
} from "@/lib/static-dot-field";

type StaticDotFieldBackgroundProps = {
  /** Use the pre-generated file in /public (default, best for reuse). */
  mode?: "asset" | "inline";
  className?: string;
  options?: StaticDotFieldOptions;
};

/**
 * Static dot grid (no hover). Use mode="asset" with /dot-field-background.svg
 * or mode="inline" for custom dimensions/colors.
 */
const StaticDotFieldBackground = ({
  mode = "asset",
  className = "",
  options,
}: StaticDotFieldBackgroundProps) => {
  if (mode === "inline") {
    const svg = buildStaticDotFieldSvg({
      ...DEFAULT_STATIC_DOT_FIELD,
      ...options,
    });
    return (
      <div
        className={`static-dot-field ${className}`.trim()}
        aria-hidden
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    );
  }

  return (
    <div
      className={`static-dot-field static-dot-field--asset ${className}`.trim()}
      aria-hidden
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={STATIC_DOT_FIELD_ASSET_PATH}
        alt=""
        width={1920}
        height={1080}
        decoding="async"
      />
    </div>
  );
};

export default StaticDotFieldBackground;
