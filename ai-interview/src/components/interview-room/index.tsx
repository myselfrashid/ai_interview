"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useInterviewLoadingSteps } from "@/features/interview/hooks/useInterviewLoadingSteps";
import { useMediaPermissions } from "@/features/interview/hooks/useMediaPermissions";
import { useWebRTCInterview } from "@/features/interview/hooks/useWebRTCInterview";
import { unlockInterviewAudio } from "@/lib/interview-audio-unlock";
import InterviewLoadingScreen from "./InterviewLoadingScreen";
import InterviewSessionView from "./InterviewSessionView";

type InterviewRoomProps = {
  sessionId: string;
};

type Phase = "gate" | "loading" | "session";

const InterviewRoom = ({ sessionId }: InterviewRoomProps) => {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("gate");
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const leaveHandledRef = useRef(false);

  const {
    combinedStream,
    permissionStatus,
    errorMessage: mediaErrorMessage,
    requestInterviewMedia,
    stopMedia,
  } = useMediaPermissions();

  const interview = useWebRTCInterview({
    sessionId,
    externalMediaStream: combinedStream,
    audioUnlocked,
  });

  const {
    preconnect,
    beginInterview,
    setMediaStream,
    setCameraStream,
    connectionState,
    error: interviewError,
  } = interview;

  const { steps, allStepsDone } = useInterviewLoadingSteps({
    started: phase === "loading",
  });

  const wireStreamToInterview = useCallback(
    (stream: MediaStream) => {
      setMediaStream(stream);
      const videoTracks = stream.getVideoTracks();
      if (videoTracks.length > 0) {
        setCameraStream(new MediaStream(videoTracks));
      }
    },
    [setCameraStream, setMediaStream],
  );

  const handleGateContinue = useCallback(async () => {
    const stream = await requestInterviewMedia();
    if (!stream) {
      return;
    }

    await unlockInterviewAudio();
    setAudioUnlocked(true);
    wireStreamToInterview(stream);
    await preconnect(stream);
    setPhase("loading");
  }, [preconnect, requestInterviewMedia, wireStreamToInterview]);

  const loadingError =
    phase === "loading" &&
      (connectionState === "failed" ||
        (allStepsDone && connectionState !== "connected"))
      ? interviewError ??
      "Unable to start video connection. Please refresh and try again."
      : null;

  useEffect(() => {
    if (phase !== "loading") {
      return;
    }
    if (!allStepsDone || connectionState !== "connected" || !combinedStream) {
      return;
    }
    void beginInterview().then((started) => {
      if (started) {
        setPhase("session");
      }
    });
  }, [
    allStepsDone,
    beginInterview,
    combinedStream,
    connectionState,
    phase,
  ]);

  const handleLeave = useCallback(() => {
    if (leaveHandledRef.current) {
      return;
    }
    leaveHandledRef.current = true;
    interview.endInterview("user_clicked_end");
    stopMedia();
    router.push(`/interview/${sessionId}/feedback`);
  }, [interview, router, sessionId, stopMedia]);

  useEffect(() => {
    if (phase !== "session" || interview.interviewState !== "completed") {
      return;
    }

    handleLeave();
  }, [handleLeave, interview.interviewState, phase]);

  const gateCanContinue = permissionStatus !== "requesting";

  return (
    <div className="interview-room">
      <div
        className={`interview-room__phase${phase === "gate" || phase === "loading" ? " interview-room__phase--visible" : ""}`}
      >
        {phase === "gate" ? (
          <InterviewLoadingScreen
            variant="gate"
            steps={steps}
            errorMessage={mediaErrorMessage}
            canContinue={gateCanContinue}
            permissionStatus={permissionStatus}
            onContinue={() => void handleGateContinue()}
          />
        ) : phase === "loading" ? (
          <InterviewLoadingScreen
            variant="loading"
            steps={steps}
            errorMessage={loadingError}
            canContinue={false}
            permissionStatus={permissionStatus}
            onContinue={() => { }}
          />
        ) : null}
      </div>
      <div
        className={`interview-room__phase interview-room__phase--session${phase === "session" ? " interview-room__phase--visible" : ""}`}
      >
        {phase === "session" ? (
          <InterviewSessionView interview={interview} onLeave={handleLeave} />
        ) : null}
      </div>
    </div>
  );
};

export default InterviewRoom;
