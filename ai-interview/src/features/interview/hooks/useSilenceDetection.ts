"use client";

import { useEffect, useRef } from "react";

export type UseSilenceDetectionOptions = {
  mediaStream: MediaStream | null;
  enabled: boolean;
  silenceDurationMs?: number;
  volumeThreshold?: number;
  onSpeechStart?: () => void;
  onSilenceDetected?: () => void;
};

const DEFAULT_SILENCE_DURATION_MS = 3000;
const DEFAULT_VOLUME_THRESHOLD = 0.02;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export function useSilenceDetection({
  mediaStream,
  enabled,
  silenceDurationMs = DEFAULT_SILENCE_DURATION_MS,
  volumeThreshold = DEFAULT_VOLUME_THRESHOLD,
  onSpeechStart,
  onSilenceDetected,
}: UseSilenceDetectionOptions): void {
  const onSpeechStartRef = useRef(onSpeechStart);
  const onSilenceDetectedRef = useRef(onSilenceDetected);

  useEffect(() => {
    onSpeechStartRef.current = onSpeechStart;
  }, [onSpeechStart]);

  useEffect(() => {
    onSilenceDetectedRef.current = onSilenceDetected;
  }, [onSilenceDetected]);

  useEffect(() => {
    if (!enabled || !mediaStream || !isBrowser()) {
      return;
    }

    const AudioContextCtor =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;

    if (!AudioContextCtor) {
      return;
    }

    let disposed = false;
    let audioContext: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let rafId = 0;
    let silenceTimer: ReturnType<typeof setTimeout> | null = null;

    let hasSpoken = false;
    let speechStartFired = false;

    const clearSilenceTimer = () => {
      if (silenceTimer) {
        clearTimeout(silenceTimer);
        silenceTimer = null;
      }
    };

    const resetDetection = () => {
      hasSpoken = false;
      speechStartFired = false;
      clearSilenceTimer();
    };

    const scheduleSilenceCheck = () => {
      clearSilenceTimer();
      silenceTimer = setTimeout(() => {
        if (!hasSpoken || disposed) {
          return;
        }
        onSilenceDetectedRef.current?.();
        resetDetection();
      }, silenceDurationMs);
    };

    try {
      audioContext = new AudioContextCtor();
      analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;
      source = audioContext.createMediaStreamSource(mediaStream);
      source.connect(analyser);

      const data = new Uint8Array(analyser.fftSize);

      const tick = () => {
        if (disposed || !analyser) {
          return;
        }

        analyser.getByteTimeDomainData(data);

        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          const normalized = (data[i] - 128) / 128;
          sum += normalized * normalized;
        }
        const rms = Math.sqrt(sum / data.length);

        if (rms >= volumeThreshold) {
          if (!hasSpoken) {
            hasSpoken = true;
            if (!speechStartFired) {
              speechStartFired = true;
              onSpeechStartRef.current?.();
            }
          }
          clearSilenceTimer();
        } else if (hasSpoken) {
          if (!silenceTimer) {
            scheduleSilenceCheck();
          }
        }

        rafId = requestAnimationFrame(tick);
      };

      void audioContext.resume();
      rafId = requestAnimationFrame(tick);
    } catch {
      // Microphone graph setup can fail if stream tracks ended.
    }

    return () => {
      disposed = true;
      clearSilenceTimer();
      cancelAnimationFrame(rafId);

      source?.disconnect();
      analyser?.disconnect();

      if (audioContext && audioContext.state !== "closed") {
        void audioContext.close();
      }
    };
  }, [enabled, mediaStream, silenceDurationMs, volumeThreshold]);
}
