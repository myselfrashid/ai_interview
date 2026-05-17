"use client";

import { useEffect, useState } from "react";
import type { ConnectionState } from "../types/interview.types";

export const LOADING_STEP_MESSAGES = [
  "Preparing your AI interview session.",
  "Setting up your interview environment.",
  "Starting secure WebRTC connection.",
  "Loading interview workspace.",
  "Finalizing session setup.",
  "You're ready to begin.",
] as const;

export type LoadingStepStatus = "pending" | "active" | "done";

export type LoadingStep = {
  id: string;
  message: string;
  status: LoadingStepStatus;
};

const STEP_DELAYS_MS = [600, 700, 800, 700, 600, 500];

function buildInitialSteps(): LoadingStep[] {
  return LOADING_STEP_MESSAGES.map((message, index) => ({
    id: `step-${index}`,
    message,
    status: index === 0 ? "active" : "pending",
  }));
}

export type UseInterviewLoadingStepsOptions = {
  connectionState: ConnectionState;
  started: boolean;
};

export type UseInterviewLoadingStepsResult = {
  steps: LoadingStep[];
  allStepsDone: boolean;
};

export function useInterviewLoadingSteps({
  connectionState,
  started,
}: UseInterviewLoadingStepsOptions): UseInterviewLoadingStepsResult {
  const [steps, setSteps] = useState<LoadingStep[]>(buildInitialSteps);

  useEffect(() => {
    if (!started) {
      return;
    }

    setSteps(buildInitialSteps());

    const timers: ReturnType<typeof setTimeout>[] = [];
    let cumulative = 0;

    for (let i = 0; i < LOADING_STEP_MESSAGES.length - 1; i += 1) {
      cumulative += STEP_DELAYS_MS[i] ?? 500;
      const nextIndex = i + 1;
      timers.push(
        setTimeout(() => {
          setSteps((prev) =>
            prev.map((step, idx) => {
              if (idx < nextIndex) {
                return { ...step, status: "done" };
              }
              if (idx === nextIndex) {
                return { ...step, status: "active" };
              }
              return step;
            }),
          );
        }, cumulative),
      );
    }

    const totalDelay = STEP_DELAYS_MS.reduce((a, b) => a + b, 0) + 400;
    timers.push(
      setTimeout(() => {
        setSteps((prev) =>
          prev.map((step) => ({ ...step, status: "done" as const })),
        );
      }, totalDelay),
    );

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [started]);

  useEffect(() => {
    if (connectionState !== "connected") {
      return;
    }
    setSteps((prev) =>
      prev.map((step, i) => {
        if (i <= 2) {
          return { ...step, status: "done" };
        }
        if (i === 3 && step.status === "pending") {
          return { ...step, status: "active" };
        }
        return step;
      }),
    );
  }, [connectionState]);

  const allStepsDone = steps.every((s) => s.status === "done");

  return { steps, allStepsDone };
}
