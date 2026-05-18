"use client";

import type { CSSProperties } from "react";

export type SpinnerProps = {
  size?: number;
  color?: string;
  className?: string;
};

const BARS = Array.from({ length: 12 }, (_, index) => ({
}));

export const Spinner = ({
  size = 20,
  color = "#8f8f8f",
  className,
}: SpinnerProps) => {
  const rootClassName = className ? `spinner ${className}` : "spinner";

  const spinnerStyle = {
    "--spinner-size": `${size}px`,
    "--spinner-color": color,
  } as CSSProperties;

  return (
    <div
      className={rootClassName}
      style={spinnerStyle}
      role="status"
      aria-label="Loading"
    >
      <div className="spinner__stage" aria-hidden>
        {BARS.map((_, index) => (
          <div
            key={index}
            className="spinner__bar"
          />
        ))}
      </div>
    </div>
  );
};
