"use client";

import { useCallback, useRef, useState } from "react";

export type MediaPermissionStatus =
  | "idle"
  | "requesting"
  | "granted"
  | "denied"
  | "error";

export type UseMediaPermissionsResult = {
  combinedStream: MediaStream | null;
  permissionStatus: MediaPermissionStatus;
  errorMessage: string | null;
  requestInterviewMedia: () => Promise<MediaStream | null>;
  stopMedia: () => void;
};

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof navigator !== "undefined";
}

function isWebRTCSupported(): boolean {
  if (!isBrowser()) {
    return false;
  }
  return (
    typeof RTCPeerConnection !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function"
  );
}

function mapMediaError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === "NotAllowedError") {
      const msg = err.message.toLowerCase();
      if (msg.includes("video") && !msg.includes("audio")) {
        return "Camera access was denied. Please enable it from your browser settings.";
      }
      if (msg.includes("audio") && !msg.includes("video")) {
        return "Microphone access was denied. Please enable it from your browser settings.";
      }
      return "Camera and microphone permissions are required for the interview.";
    }
    if (err.name === "NotFoundError") {
      const msg = err.message.toLowerCase();
      if (msg.includes("video") || msg.includes("camera")) {
        return "We couldn't detect a camera. Please connect one and try again.";
      }
      if (msg.includes("audio") || msg.includes("microphone")) {
        return "We couldn't detect a microphone. Please connect one and try again.";
      }
      return "We couldn't detect a microphone. Please connect one and try again.";
    }
    if (
      err.name === "NotReadableError" ||
      err.name === "AbortError" ||
      err.name === "SecurityError"
    ) {
      return "Unable to start video connection. Please refresh and try again.";
    }
  }

  if (err instanceof Error && err.message) {
    return "Unable to start video connection. Please refresh and try again.";
  }

  return "Something went wrong while setting up your interview environment. Please try again.";
}

export function useMediaPermissions(): UseMediaPermissionsResult {
  const [combinedStream, setCombinedStream] = useState<MediaStream | null>(null);
  const [permissionStatus, setPermissionStatus] =
    useState<MediaPermissionStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopMedia = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCombinedStream(null);
    setPermissionStatus((prev) => (prev === "denied" ? "denied" : "idle"));
  }, []);

  const requestInterviewMedia = useCallback(async (): Promise<MediaStream | null> => {
    if (!isBrowser()) {
      setErrorMessage(
        "Something went wrong while setting up your interview environment. Please try again.",
      );
      setPermissionStatus("error");
      return null;
    }

    if (!isWebRTCSupported()) {
      setErrorMessage(
        "Your browser does not support WebRTC. Please use a supported browser.",
      );
      setPermissionStatus("error");
      return null;
    }

    setPermissionStatus("requesting");
    setErrorMessage(null);

    try {
      stopMedia();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: true,
      });
      streamRef.current = stream;
      setCombinedStream(stream);
      setPermissionStatus("granted");
      return stream;
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        try {
          const audioOnly = await navigator.mediaDevices.getUserMedia({
            audio: true,
            video: false,
          });
          audioOnly.getTracks().forEach((t) => t.stop());
          setErrorMessage(
            "Camera access was denied. Please enable it from your browser settings.",
          );
        } catch (audioErr: unknown) {
          if (audioErr instanceof DOMException && audioErr.name === "NotAllowedError") {
            setErrorMessage(
              "Camera and microphone permissions are required for the interview.",
            );
          } else {
            setErrorMessage(
              "Microphone access was denied. Please enable it from your browser settings.",
            );
          }
        }
        setPermissionStatus("denied");
        return null;
      }

      const message = mapMediaError(err);
      setErrorMessage(message);
      setPermissionStatus(
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "denied"
          : "error",
      );
      return null;
    }
  }, [stopMedia]);

  return {
    combinedStream,
    permissionStatus,
    errorMessage,
    requestInterviewMedia,
    stopMedia,
  };
}
