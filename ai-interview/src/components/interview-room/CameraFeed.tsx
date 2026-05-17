"use client";

import { useEffect, useRef } from "react";

type CameraFeedProps = {
  stream: MediaStream | null;
  participantName?: string;
};

const CameraFeed = ({
  stream,
  participantName = "You",
}: CameraFeedProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    video.srcObject = stream;
    if (stream) {
      void video.play().catch(() => {});
    }
  }, [stream]);

  return (
    <div className="interview-camera-pip">
      <video
        ref={videoRef}
        className="interview-camera-pip__video"
        autoPlay
        muted
        playsInline
      />
      <div className="interview-camera-pip__live">
        <span className="interview-camera-pip__live-dot" />
        Live
      </div>
      <div className="interview-camera-pip__name">{participantName}</div>
    </div>
  );
};

export default CameraFeed;
