"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { WEBP_DISPLACEMENT_MAP } from "@/lib/liquid-glass-displacement-map";
import { cn } from "@/lib/utils";

const glassButtonVariants = cva(
  "btn-liquid group/liquid relative isolate inline-flex cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-full border border-white/20 bg-transparent text-white shadow-[0_18px_60px_-24px_var(--btn-liquid-accent)] ring-1 ring-white/10 transition-[filter,transform] duration-300 ease-out disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black/40",
  {
    variants: {
      size: {
        default: "px-6 py-3.5 text-base font-semibold",
        sm: "px-4 py-2 text-sm font-semibold",
        lg: "px-8 py-4 text-lg font-semibold",
        icon: "h-10 w-10 gap-0 p-0",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
);

export interface GlassButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
  VariantProps<typeof glassButtonVariants> {
  contentClassName?: string;
  lensClassName?: string;
  /** CSS color used by the glass glow/highlights. */
  accentColor?: string;
  /** e.g. "color-mix(in srgb, var(--shader-accent-magenta) 24%, transparent)" */
  glassColor?: string;
}

type GlassButtonStyle = React.CSSProperties & {
  "--btn-liquid-accent"?: string;
  "--btn-liquid-lens-bg"?: string;
};

const GlassButton = React.forwardRef<HTMLButtonElement, GlassButtonProps>(
  (
    {
      className,
      children,
      size = "default",
      contentClassName,
      lensClassName,
      accentColor = "var(--shader-accent-warm)",
      glassColor,
      style,
      ...props
    },
    ref,
  ) => {
    const filterId = React.useId().replace(/[^a-zA-Z0-9_-]/g, "");
    const filterRef = `liquid-glass-${filterId}`;
    const buttonStyle: GlassButtonStyle = {
      ...style,
      "--btn-liquid-accent": accentColor,
      "--btn-liquid-lens-bg":
        glassColor ??
        "color-mix(in srgb, var(--btn-liquid-accent) 24%, transparent)",
    };

    return (
      <>
        <svg
          className="pointer-events-none absolute h-0 w-0 overflow-hidden"
          aria-hidden="true"
        >
          <filter id={filterRef} primitiveUnits="objectBoundingBox">
            <feImage
              result="map"
              width="100%"
              height="100%"
              x="0"
              y="0"
              href={WEBP_DISPLACEMENT_MAP}
              preserveAspectRatio="none"
            />
            <feGaussianBlur in="SourceGraphic" stdDeviation="0.01" result="blur" />
            <feDisplacementMap
              in="blur"
              in2="map"
              scale="0.5"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </svg>

        <style>{`
          [data-liquid-glass="${filterId}"] {
            appearance: none;
            --glass-reflex-light: 1;
            --glass-reflex-dark: 1;
          }

          [data-liquid-glass="${filterId}"] .btn-liquid-lens {
            background:
              radial-gradient(
                circle at 20% 16%,
                color-mix(in srgb, white 48%, transparent),
                transparent 30%
              ),
              linear-gradient(
                135deg,
                color-mix(in srgb, white 24%, transparent) 0%,
                transparent 34%,
                color-mix(in srgb, var(--btn-liquid-accent) 42%, transparent) 100%
              ),
              var(--btn-liquid-lens-bg);
            backdrop-filter: blur(12px) url(#${filterRef}) saturate(190%) contrast(112%);
            -webkit-backdrop-filter: blur(12px) saturate(190%) contrast(112%);
            box-shadow:
              inset 0 0 0 1px color-mix(in srgb, white calc(var(--glass-reflex-light) * 22%), transparent),
              inset 1.8px 3px 0 -2px color-mix(in srgb, white calc(var(--glass-reflex-light) * 92%), transparent),
              inset -2px -2px 0 -2px color-mix(in srgb, white calc(var(--glass-reflex-light) * 82%), transparent),
              inset -3px -8px 1px -6px color-mix(in srgb, white calc(var(--glass-reflex-light) * 62%), transparent),
              inset -0.3px -1px 4px 0 color-mix(in srgb, black calc(var(--glass-reflex-dark) * 14%), transparent),
              inset -1.5px 2.5px 0 -2px color-mix(in srgb, black calc(var(--glass-reflex-dark) * 20%), transparent),
              inset 0 3px 4px -2px color-mix(in srgb, black calc(var(--glass-reflex-dark) * 20%), transparent),
              inset 2px -6.5px 1px -4px color-mix(in srgb, black calc(var(--glass-reflex-dark) * 10%), transparent),
              inset 0 -18px 38px -28px color-mix(in srgb, var(--btn-liquid-accent) 88%, transparent),
              0 1px 5px color-mix(in srgb, black calc(var(--glass-reflex-dark) * 10%), transparent),
              0 8px 20px color-mix(in srgb, black calc(var(--glass-reflex-dark) * 10%), transparent),
              0 18px 56px -24px color-mix(in srgb, var(--btn-liquid-accent) 82%, transparent);
            transition:
              background 400ms cubic-bezier(1, 0, 0.4, 1),
              box-shadow 400ms cubic-bezier(1, 0, 0.4, 1);
          }

          [data-liquid-glass="${filterId}"] .btn-liquid-lens::before,
          [data-liquid-glass="${filterId}"] .btn-liquid-lens::after {
            position: absolute;
            inset: 0;
            content: "";
            border-radius: inherit;
            pointer-events: none;
          }

          [data-liquid-glass="${filterId}"] .btn-liquid-lens::before {
            background:
              linear-gradient(
                102deg,
                transparent 0%,
                color-mix(in srgb, white 34%, transparent) 42%,
                transparent 60%
              ),
              radial-gradient(
                circle at 76% 78%,
                color-mix(in srgb, var(--btn-liquid-accent) 52%, transparent),
                transparent 42%
              );
            mix-blend-mode: screen;
            opacity: 0.72;
          }

          [data-liquid-glass="${filterId}"] .btn-liquid-lens::after {
            inset: 1px;
            border: 1px solid color-mix(in srgb, white 28%, transparent);
            box-shadow:
              inset 0 1px 2px color-mix(in srgb, white 46%, transparent),
              inset 0 -1px 2px color-mix(in srgb, var(--btn-liquid-accent) 48%, transparent);
          }

          [data-liquid-glass="${filterId}"] .btn-liquid-text {
            text-shadow:
              0 1px 2px color-mix(in srgb, black 62%, transparent),
              0 0 16px color-mix(in srgb, var(--btn-liquid-accent) 72%, transparent);
            transition: color 400ms cubic-bezier(1, 0, 0.4, 1);
          }

          @media (hover: hover) {
            [data-liquid-glass="${filterId}"]:not(:disabled):hover {
            }

            [data-liquid-glass="${filterId}"]:not(:disabled):hover .btn-liquid-lens {
              background:
                radial-gradient(
                  circle at 20% 16%,
                  color-mix(in srgb, white 58%, transparent),
                  transparent 30%
                ),
                linear-gradient(
                  135deg,
                  color-mix(in srgb, white 28%, transparent) 0%,
                  transparent 34%,
                  color-mix(in srgb, var(--btn-liquid-accent) 54%, transparent) 100%
                ),
                color-mix(in srgb, var(--btn-liquid-accent) 34%, transparent);
            }
          }

          [data-liquid-glass="${filterId}"]:not(:disabled):active {
            transform: scale(0.96);
          }
        `}</style>

        <button
          data-liquid-glass={filterId}
          className={cn(glassButtonVariants({ size }), className)}
          ref={ref}
          style={buttonStyle}
          {...props}
        >
          <span
            className={cn(
              "btn-liquid-lens pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[inherit]",
              lensClassName,
            )}
            aria-hidden
          />

          <span
            className={cn(
              "btn-liquid-text relative z-10 flex w-full select-none items-center justify-center gap-[inherit]",
              contentClassName,
            )}
          >
            {children}
          </span>
        </button>
      </>
    );
  },
);
GlassButton.displayName = "GlassButton";

export { GlassButton, glassButtonVariants };
