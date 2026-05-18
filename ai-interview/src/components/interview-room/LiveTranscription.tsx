"use client";

import type { InterviewState } from "@/features/interview/types/interview.types";

type LiveTranscriptionProps = {
  interviewState: InterviewState;
  questionText: string | null;
};

const LiveTranscription = ({
  interviewState,
  questionText,
}: LiveTranscriptionProps) => {
  const isUserPhase =
    interviewState === "user_speaking" || interviewState === "listening";

  const label = isUserPhase ? "Your response" : "Interviewer";
  const text = isUserPhase
    ? interviewState === "user_speaking"
      ? "Listening to your answer…"
      : "Waiting for your response…"
    : questionText ?? "Preparing question…";

  return (
    <div className="interview-live-transcript">
      <span className="interview-live-transcript__label">{label}</span>
      <p className="interview-live-transcript__text">{text}</p>
    </div>
  );
};

export default LiveTranscription;
