"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type UseCameraResult = {
  cameraStream: MediaStream | null;
  setCameraStream: (stream: MediaStream | null) => void;
  stopCamera: () => void;
};

/** Manages camera video tracks from an external combined stream or dedicated stream. */
export function useCamera(initialStream: MediaStream | null = null): UseCameraResult {
  const [cameraStream, setCameraStreamState] = useState<MediaStream | null>(
    initialStream,
  );
  const ownedStreamRef = useRef<MediaStream | null>(null);

  const setCameraStream = useCallback((stream: MediaStream | null) => {
    setCameraStreamState(stream);
  }, []);

  const stopCamera = useCallback(() => {
    const owned = ownedStreamRef.current;
    if (owned) {
      for (const track of owned.getVideoTracks()) {
        track.stop();
      }
      ownedStreamRef.current = null;
    }
    setCameraStreamState(null);
  }, []);

  useEffect(() => {
    return () => {
      const owned = ownedStreamRef.current;
      if (owned) {
        for (const track of owned.getVideoTracks()) {
          track.stop();
        }
      }
    };
  }, []);

  return {
    cameraStream,
    setCameraStream,
    stopCamera,
  };
}
