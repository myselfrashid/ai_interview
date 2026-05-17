"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type MicrophonePermissionState =
  | "idle"
  | "requesting"
  | "granted"
  | "denied"
  | "error";

export type UseMicrophoneResult = {
  mediaStream: MediaStream | null;
  permissionState: MicrophonePermissionState;
  error: string | null;
  requestMicrophone: () => Promise<MediaStream | null>;
  stopMicrophone: () => void;
};

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof navigator !== "undefined";
}

export function useMicrophone(): UseMicrophoneResult {
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const [permissionState, setPermissionState] =
    useState<MicrophonePermissionState>("idle");
  const [error, setError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopMicrophone = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setMediaStream(null);
    setPermissionState((prev) => (prev === "denied" ? "denied" : "idle"));
  }, []);

  const requestMicrophone = useCallback(async (): Promise<MediaStream | null> => {
    if (!isBrowser()) {
      setError("Microphone is not available during server rendering.");
      setPermissionState("error");
      return null;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError("getUserMedia is not supported in this browser.");
      setPermissionState("error");
      return null;
    }

    setPermissionState("requesting");
    setError(null);

    try {
      stopMicrophone();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      setMediaStream(stream);
      setPermissionState("granted");
      return stream;
    } catch (err: unknown) {
      const message =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Microphone permission was denied."
          : err instanceof Error
            ? err.message
            : "Failed to access microphone.";

      setError(message);
      setPermissionState(
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "denied"
          : "error",
      );
      return null;
    }
  }, [stopMicrophone]);

  useEffect(() => {
    return () => {
      const stream = streamRef.current;
      if (stream) {
        for (const track of stream.getTracks()) {
          track.stop();
        }
        streamRef.current = null;
      }
    };
  }, []);

  return {
    mediaStream,
    permissionState,
    error,
    requestMicrophone,
    stopMicrophone,
  };
}
