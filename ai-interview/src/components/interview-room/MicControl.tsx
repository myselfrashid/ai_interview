"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  MIC_IDLE_COUNTDOWN_MS,
  MIC_IDLE_MODAL_MS,
  MIC_IDLE_TOOLTIP_MS,
} from "./constants";

type MicControlProps = {
  micEnabled: boolean;
  onToggle: () => void;
  onShowIdleModal: (show: boolean) => void;
  idleModalOpen: boolean;
};

const TOOLTIP_MESSAGES = ["Are you talking?", "Are you still there?"] as const;

const MicIcon = ({ muted }: { muted: boolean }) => (
  <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden>
    {muted ? (
      <>
        <path
          d="M14 17a4 4 0 004-4V9a4 4 0 00-8 0v4a4 4 0 004 4z"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path d="M8 13v1a6 6 0 0012 0v-1M14 20v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M6 6l16 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ) : (
      <>
        <path
          d="M14 17a4 4 0 004-4V9a4 4 0 00-8 0v4a4 4 0 004 4z"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path d="M8 13v1a6 6 0 0012 0v-1M11 20h6M14 23v-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </>
    )}
  </svg>
);

const MicControl = ({
  micEnabled,
  onToggle,
  onShowIdleModal,
  idleModalOpen,
}: MicControlProps) => {
  const [tooltipVisible, setTooltipVisible] = useState(false);
  const [tooltipIndex, setTooltipIndex] = useState(0);
  const mutedAtRef = useRef<number | null>(null);
  const tooltipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const modalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = useCallback(() => {
    if (tooltipTimerRef.current) {
      clearTimeout(tooltipTimerRef.current);
      tooltipTimerRef.current = null;
    }
    if (modalTimerRef.current) {
      clearTimeout(modalTimerRef.current);
      modalTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (micEnabled) {
      mutedAtRef.current = null;
      setTooltipVisible(false);
      onShowIdleModal(false);
      clearTimers();
      return;
    }

    mutedAtRef.current = Date.now();

    tooltipTimerRef.current = setTimeout(() => {
      setTooltipVisible(true);
      setTooltipIndex(0);
    }, MIC_IDLE_TOOLTIP_MS);

    modalTimerRef.current = setTimeout(() => {
      setTooltipVisible(false);
      onShowIdleModal(true);
    }, MIC_IDLE_MODAL_MS);

    return clearTimers;
  }, [clearTimers, micEnabled, onShowIdleModal]);

  useEffect(() => {
    if (!tooltipVisible || micEnabled) {
      return;
    }
    const interval = setInterval(() => {
      setTooltipIndex((i) => (i + 1) % TOOLTIP_MESSAGES.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [micEnabled, tooltipVisible]);

  return (
    <div className="interview-mic">
      {tooltipVisible && !idleModalOpen ? (
        <p className="interview-mic__tooltip" role="status">
          {TOOLTIP_MESSAGES[tooltipIndex]}
        </p>
      ) : null}
      <button
        type="button"
        className={`interview-mic__btn${micEnabled ? "" : " interview-mic__btn--muted"}`}
        onClick={onToggle}
        aria-label={micEnabled ? "Mute microphone" : "Unmute microphone"}
        aria-pressed={!micEnabled}
      >
        <MicIcon muted={!micEnabled} />
      </button>
    </div>
  );
};

export default MicControl;
