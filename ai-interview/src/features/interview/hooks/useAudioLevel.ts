"use client";

import { getInterviewAudioContext } from "@/lib/interview-audio-unlock";
import { useEffect, useRef, useState } from "react";

export type UseAudioLevelOptions = {
  mediaStream: MediaStream | null;
  playbackAudio: HTMLAudioElement | null;
  enabled: boolean;
  audioUnlocked: boolean;
  isPlaybackActive: boolean;
};

export function useAudioLevel({
  mediaStream,
  playbackAudio,
  enabled,
  audioUnlocked,
  isPlaybackActive,
}: UseAudioLevelOptions): number {
  const [level, setLevel] = useState(0);
  const levelRef = useRef(0);

  useEffect(() => {
    if (!enabled || !audioUnlocked) {
      setLevel(0);
      return;
    }

    const audioContext = getInterviewAudioContext();
    if (!audioContext) {
      return;
    }

    let disposed = false;
    const micAnalyser = audioContext.createAnalyser();
    micAnalyser.fftSize = 256;
    micAnalyser.smoothingTimeConstant = 0.85;

    const playbackAnalyser = audioContext.createAnalyser();
    playbackAnalyser.fftSize = 256;
    playbackAnalyser.smoothingTimeConstant = 0.85;

    let micSource: MediaStreamAudioSourceNode | null = null;
    let playbackSource: MediaElementAudioSourceNode | null = null;
    let rafId = 0;

    const micData = new Uint8Array(micAnalyser.fftSize);
    const playbackData = new Uint8Array(playbackAnalyser.fftSize);

    const connectMic = (stream: MediaStream) => {
      micSource = audioContext.createMediaStreamSource(stream);
      micSource.connect(micAnalyser);
    };

    if (mediaStream) {
      connectMic(mediaStream);
    }

    const connectPlayback = (audio: HTMLAudioElement) => {
      try {
        playbackSource = audioContext.createMediaElementSource(audio);
        playbackSource.connect(playbackAnalyser);
        playbackAnalyser.connect(audioContext.destination);
      } catch {
        // Already connected to another context
      }
    };

    if (playbackAudio && isPlaybackActive) {
      connectPlayback(playbackAudio);
    }

    const computeRms = (analyser: AnalyserNode, buffer: Uint8Array<ArrayBuffer>) => {
      analyser.getByteTimeDomainData(buffer);
      let sum = 0;
      for (let i = 0; i < buffer.length; i += 1) {
        const normalized = (buffer[i] - 128) / 128;
        sum += normalized * normalized;
      }
      return Math.sqrt(sum / buffer.length);
    };

    const tick = () => {
      if (disposed) {
        return;
      }

      let micLevel = 0;
      let playbackLevel = 0;

      if (mediaStream?.getAudioTracks().some((t) => t.enabled)) {
        micLevel = computeRms(micAnalyser, micData);
      }

      if (isPlaybackActive && playbackAudio) {
        playbackLevel = computeRms(playbackAnalyser, playbackData);
      }

      const next = Math.min(1, Math.max(micLevel, playbackLevel) * 2.5);
      const smoothed = levelRef.current * 0.7 + next * 0.3;
      levelRef.current = smoothed;
      setLevel(smoothed);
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
      micSource?.disconnect();
      playbackSource?.disconnect();
      playbackAnalyser.disconnect();
      micAnalyser.disconnect();
      levelRef.current = 0;
      setLevel(0);
    };
  }, [audioUnlocked, enabled, isPlaybackActive, mediaStream, playbackAudio]);

  return level;
}
