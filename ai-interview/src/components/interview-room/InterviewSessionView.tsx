"use client";

import { useState } from "react";
import type { UseWebRTCInterviewResult } from "@/features/interview/hooks/useWebRTCInterview";
import CameraFeed from "./CameraFeed";
import EndInterviewDialog from "./EndInterviewDialog";
import InterviewWaveform from "./InterviewWaveform";
import LiveTranscription from "./LiveTranscription";
import MicControl from "./MicControl";
import MicIdleDialog from "./MicIdleDialog";

type InterviewSessionViewProps = {
  interview: UseWebRTCInterviewResult;
  onLeave: () => void;
};

const InterviewSessionView = ({
  interview,
  onLeave,
}: InterviewSessionViewProps) => {
  const [endDialogOpen, setEndDialogOpen] = useState(false);
  const [idleModalOpen, setIdleModalOpen] = useState(false);

  const videoStream =
    interview.cameraStream ??
    (interview.mediaStream
      ? new MediaStream(interview.mediaStream.getVideoTracks())
      : null);

  return (
    <section className="interview-session">
      <div className="interview-session__bg">
      </div>

      <header className="interview-session__header">
        <div className="interview-session__title-block">
          <h1 className="interview-session__title">AI Interview</h1>
        </div>
        <button
          type="button"
          className="interview-session__leave-btn"
          onClick={() => setEndDialogOpen(true)}
        >
          End Interview
        </button>
      </header>

      <main className="interview-session__main">
        <InterviewWaveform audioLevel={interview.audioLevel} />
        <LiveTranscription
          interviewState={interview.interviewState}
          questionText={interview.currentQuestion?.questionText ?? null}
        />
      </main>

      <footer className="interview-session__footer">
        <MicControl
          micEnabled={interview.micEnabled}
          micAudioLevel={interview.micAudioLevel}
          onToggle={() => interview.setMicEnabled(!interview.micEnabled)}
          onShowIdleModal={setIdleModalOpen}
          idleModalOpen={idleModalOpen}
        />
        <CameraFeed stream={videoStream} />
      </footer>

      <EndInterviewDialog
        open={endDialogOpen}
        onCancel={() => setEndDialogOpen(false)}
        onLeave={() => {
          setEndDialogOpen(false);
          onLeave();
        }}
      />

      <MicIdleDialog
        open={idleModalOpen}
        onImHere={() => {
          interview.sendHeartbeat();
          interview.setMicEnabled(true);
          setIdleModalOpen(false);
        }}
        onTimeout={onLeave}
      />
    </section>
  );
};

export default InterviewSessionView;
