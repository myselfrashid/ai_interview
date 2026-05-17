"use client";

import { useState } from "react";
import StaticDotFieldBackground from "@/components/dot-field/StaticDotFieldBackground";
import type { UseMockWebRTCInterviewResult } from "@/features/interview/hooks/useMockWebRTCInterview";
import CameraFeed from "./CameraFeed";
import EndInterviewDialog from "./EndInterviewDialog";
import InterviewWaveform from "./InterviewWaveform";
import LiveTranscription from "./LiveTranscription";
import MicControl from "./MicControl";
import MicIdleDialog from "./MicIdleDialog";
import TranscriptionDrawer from "./TranscriptionDrawer";

type InterviewSessionViewProps = {
  interview: UseMockWebRTCInterviewResult;
  onLeave: () => void;
};

const InterviewSessionView = ({
  interview,
  onLeave,
}: InterviewSessionViewProps) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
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
        <StaticDotFieldBackground mode="asset" />
      </div>

      <header className="interview-session__header">
        <button
          type="button"
          className="interview-session__transcription-btn"
          onClick={() => setDrawerOpen(true)}
        >
          Transcription
        </button>
        <div className="interview-session__title-block">
          <h1 className="interview-session__title">UI/UX Designer Interview</h1>
          <span className="interview-session__live-pill">
            <span className="interview-session__live-dot" />
            Live
          </span>
        </div>
        <button
          type="button"
          className="interview-session__leave-btn"
          onClick={() => setEndDialogOpen(true)}
        >
          Leave Meeting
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
          onToggle={() => interview.setMicEnabled(!interview.micEnabled)}
          onShowIdleModal={setIdleModalOpen}
          idleModalOpen={idleModalOpen}
        />
        <CameraFeed stream={videoStream} />
      </footer>

      <TranscriptionDrawer
        open={drawerOpen}
        messages={interview.transcript}
        onClose={() => setDrawerOpen(false)}
      />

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
