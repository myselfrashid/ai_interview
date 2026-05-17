"use client";

import { useEffect, useRef } from "react";

type InterviewWaveformProps = {
  audioLevel: number;
};

const LAYER_COUNT = 6;
const COLORS = [
  "rgba(101, 73, 244, 0.2)",
  "rgba(124, 58, 237, 0.35)",
  "rgba(139, 92, 246, 0.45)",
  "rgba(168, 85, 247, 0.55)",
  "rgba(192, 132, 252, 0.7)",
  "rgba(236, 72, 153, 0.95)",
];

const InterviewWaveform = ({ audioLevel }: InterviewWaveformProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const phaseRef = useRef(0);
  const levelRef = useRef(audioLevel);

  useEffect(() => {
    levelRef.current = audioLevel;
  }, [audioLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    let rafId = 0;

    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const centerY = height / 2;
      const level = levelRef.current;
      const amplitude = 8 + level * 90;
      phaseRef.current += 0.04 + level * 0.06;

      for (let layer = 0; layer < LAYER_COUNT; layer += 1) {
        ctx.beginPath();
        const layerAmp = amplitude * (0.45 + layer * 0.12);
        const phaseOffset = phaseRef.current + layer * 0.35;

        for (let x = 0; x <= width; x += 2) {
          const t = x / width;
          const envelope = Math.sin(t * Math.PI);
          const y =
            centerY +
            Math.sin(t * Math.PI * 3 + phaseOffset) *
              layerAmp *
              envelope *
              (0.85 + layer * 0.03);
          if (x === 0) {
            ctx.moveTo(x, y);
          } else {
            ctx.lineTo(x, y);
          }
        }

        ctx.strokeStyle = COLORS[layer] ?? COLORS[COLORS.length - 1];
        ctx.lineWidth = 2 + layer * 0.35;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="interview-waveform"
      aria-hidden
    />
  );
};

export default InterviewWaveform;
