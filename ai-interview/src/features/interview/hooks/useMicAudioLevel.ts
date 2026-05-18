"use client";

import { getInterviewAudioContext } from "@/lib/interview-audio-unlock";
import { useEffect, useRef, useState } from "react";

type UseMicAudioLevelOptions = {
  mediaStream: MediaStream | null;
  enabled: boolean;
  audioUnlocked: boolean;
};

export function useMicAudioLevel({
  mediaStream,
  enabled,
  audioUnlocked,
}: UseMicAudioLevelOptions): number {
  const [micLevel, setMicLevel] = useState(0);
  const levelRef = useRef(0);

  useEffect(() => {
    if (!enabled || !audioUnlocked || !mediaStream) {
      setMicLevel(0);
      return;
    }

    const audioContext = getInterviewAudioContext();
    if (!audioContext) {
      return;
    }

    let disposed = false;
    let rafId = 0;
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.85;

    const source = audioContext.createMediaStreamSource(mediaStream);
    source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);

    const computeRms = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) {
        const normalized = (data[i] - 128) / 128;
        sum += normalized * normalized;
      }
      return Math.sqrt(sum / data.length);
    };

    const tick = () => {
      if (disposed) {
        return;
      }

      const hasEnabledAudioTrack = mediaStream.getAudioTracks().some((track) => track.enabled);
      const raw = hasEnabledAudioTrack ? computeRms() : 0;
      const scaled = Math.min(1, raw * 2.5);
      const smoothed = levelRef.current * 0.7 + scaled * 0.3;
      levelRef.current = smoothed;
      setMicLevel(smoothed);
      rafId = requestAnimationFrame(tick);
    };

    void audioContext.resume().then(() => {
      if (!disposed) {
        rafId = requestAnimationFrame(tick);
      }
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      source.disconnect();
      analyser.disconnect();
      levelRef.current = 0;
      setMicLevel(0);
    };
  }, [audioUnlocked, enabled, mediaStream]);

  return micLevel;
}
