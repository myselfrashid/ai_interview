"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RELAY_WS_URL } from "../../../config/interviewApi";
import { useSpeech } from "@/hooks/useSpeech";
import { unlockInterviewAudio } from "@/lib/interview-audio-unlock";
import {
  endInterview as endInterviewApi,
  startInterview,
} from "../services/interviewApi";
import { InterviewRelayClient } from "@/features/interview/services/interviewRelayClient";
import type { RelayInboundMessage } from "../types/relay.types";
import type { TranscriptMessage } from "../types/transcript.types";
import type {
  ConnectionState,
  EndInterviewReason,
  InterviewQuestion,
  InterviewState,
} from "../types/interview.types";
import { useAudioLevel } from "./useAudioLevel";
import { useMicAudioLevel } from "./useMicAudioLevel";
import { useSilenceDetection } from "./useSilenceDetection";
import {
  AudioAnswerRecorder,
  blobToBase64,
} from "../utils/audioAnswerRecorder";

export type UseWebRTCInterviewOptions = {
  sessionId: string;
  externalMediaStream?: MediaStream | null;
  audioUnlocked?: boolean;
  silenceDurationMs?: number;
};

export type UseWebRTCInterviewResult = {
  sessionId: string;
  interviewState: InterviewState;
  connectionState: ConnectionState;
  currentQuestion: InterviewQuestion | null;
  currentQuestionId: string | null;
  error: string | null;
  isSpeaking: boolean;
  mediaStream: MediaStream | null;
  cameraStream: MediaStream | null;
  micEnabled: boolean;
  transcript: TranscriptMessage[];
  audioLevel: number;
  micAudioLevel: number;
  playbackAudio: HTMLAudioElement | null;
  preconnect: (stream?: MediaStream | null) => Promise<void>;
  beginInterview: () => Promise<boolean>;
  setMicEnabled: (enabled: boolean) => void;
  sendHeartbeat: () => void;
  endInterview: (reason?: EndInterviewReason) => void;
  retryConnection: () => Promise<void>;
  stopAll: () => void;
  setCameraStream: (stream: MediaStream | null) => void;
  setMediaStream: (stream: MediaStream | null) => void;
};

export function useWebRTCInterview({
  sessionId,
  externalMediaStream = null,
  audioUnlocked = false,
  silenceDurationMs = 3000,
}: UseWebRTCInterviewOptions): UseWebRTCInterviewResult {
  const relayRef = useRef<InterviewRelayClient | null>(null);
  const recorderRef = useRef<AudioAnswerRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const turnRef = useRef(0);
  const connectInFlightRef = useRef(false);
  const interviewStartedRef = useRef(false);
  const interviewCompletedRef = useRef(false);
  const candidateIdRef = useRef<string | null>(null);
  const isSendingAnswerRef = useRef(false);
  const answerCaptureActiveRef = useRef(false);
  const sendRecordedAnswerRef = useRef<() => Promise<void>>(async () => {});
  const speechReadyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const speechReadyGenerationRef = useRef(0);
  const speakQueueRef = useRef(Promise.resolve(true));
  const isCleaningUpRef = useRef(false);

  const [interviewStarted, setInterviewStarted] = useState(false);
  const [speechDetectionReady, setSpeechDetectionReady] = useState(false);
  const [interviewState, setInterviewState] = useState<InterviewState>("idle");
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("idle");
  const [currentQuestion, setCurrentQuestion] =
    useState<InterviewQuestion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mediaStream, setMediaStreamState] = useState<MediaStream | null>(null);
  const [cameraStream, setCameraStreamState] = useState<MediaStream | null>(
    null,
  );
  const [micEnabled, setMicEnabledState] = useState(true);
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [playbackAudioEl, setPlaybackAudioEl] =
    useState<HTMLAudioElement | null>(null);
  const [isSendingAnswer, setIsSendingAnswer] = useState(false);

  const {
    isPlaying,
    speak,
    cancel: stopSpeech,
    error: speechError,
    getPlaybackAudio,
  } = useSpeech();

  const clearSpeechReadyTimer = useCallback(() => {
    if (speechReadyTimerRef.current) {
      clearTimeout(speechReadyTimerRef.current);
      speechReadyTimerRef.current = null;
    }
  }, []);

  const invalidateSpeechReady = useCallback(() => {
    speechReadyGenerationRef.current += 1;
    clearSpeechReadyTimer();
    setSpeechDetectionReady(false);
  }, [clearSpeechReadyTimer]);

  const scheduleSpeechReady = useCallback(
    (delayMs = 700) => {
      clearSpeechReadyTimer();
      const generation = speechReadyGenerationRef.current;
      speechReadyTimerRef.current = setTimeout(() => {
        speechReadyTimerRef.current = null;
        if (generation !== speechReadyGenerationRef.current) {
          return;
        }
        setSpeechDetectionReady(true);
      }, delayMs);
    },
    [clearSpeechReadyTimer],
  );

  const appendTranscript = useCallback(
    (role: TranscriptMessage["role"], text: string) => {
      setTranscript((prev) => [
        ...prev,
        {
          id: `${role}-${Date.now()}-${prev.length}`,
          role,
          text,
          timestamp: new Date().toISOString(),
        },
      ]);
    },
    [],
  );

  const setQuestionFromAssistantText = useCallback(
    (text: string) => {
      turnRef.current += 1;
      setCurrentQuestion({
        questionId: `turn-${turnRef.current}`,
        questionNumber: turnRef.current,
        questionText: text,
      });
      appendTranscript("assistant", text);
    },
    [appendTranscript],
  );

  const setFillerFromAssistantText = useCallback((text: string) => {
    setCurrentQuestion({
      questionId: `filler-${Date.now()}`,
      questionNumber: turnRef.current,
      questionText: text,
    });
  }, []);

  const speakAssistantText = useCallback(
    async (
      text: string,
      stateAfterSpeak: InterviewState,
      style?: string,
    ): Promise<boolean> => {
      const trimmed = text.trim();
      if (!trimmed) {
        return true;
      }
      setInterviewState("ai_speaking");
      try {
        const played = await speak(trimmed, { style });
        if (!played) {
          throw new Error("Speech playback did not complete.");
        }
        setPlaybackAudioEl(getPlaybackAudio());
        if (!isCleaningUpRef.current) {
          setInterviewState(stateAfterSpeak);
        }
        return true;
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : "Text-to-speech failed.";
        setError(msg);
        if (!isCleaningUpRef.current) {
          setInterviewState(stateAfterSpeak);
        }
        return false;
      }
    },
    [getPlaybackAudio, speak],
  );

  const queueSpeak = useCallback(
    (text: string, stateAfterSpeak: InterviewState, style?: string) => {
      const next = speakQueueRef.current.then(() =>
        speakAssistantText(text, stateAfterSpeak, style),
      );
      speakQueueRef.current = next.catch(() => false);
      return next;
    },
    [speakAssistantText],
  );

  const getRelay = useCallback(() => {
    if (!relayRef.current) {
      relayRef.current = new InterviewRelayClient();
    }
    return relayRef.current;
  }, []);

  const getRecorder = useCallback(() => {
    if (!recorderRef.current) {
      recorderRef.current = new AudioAnswerRecorder();
    }
    return recorderRef.current;
  }, []);

  const handleRelayMessage = useCallback(
    (message: RelayInboundMessage) => {
      if (interviewCompletedRef.current) {
        return;
      }

      if (message.session_id && message.session_id !== sessionId) {
        return;
      }

      if (message.type === "filler") {
        const fillerText = (message.text ?? "").trim();
        const speechStyle = message.style ?? message.response_style;
        setInterviewState("processing");
        if (!fillerText) {
          setCurrentQuestion(null);
          return;
        }

        setFillerFromAssistantText(fillerText);
        void unlockInterviewAudio()
          .catch(() => undefined)
          .finally(() => {
            void queueSpeak(fillerText, "processing", speechStyle);
          });
        return;
      }

      if (message.type === "interview_response") {
        const responseText = (message.response ?? message.text ?? "").trim();
        const speechStyle = message.style ?? message.response_style;
        if (!responseText) {
          return;
        }

        isSendingAnswerRef.current = false;
        setIsSendingAnswer(false);
        answerCaptureActiveRef.current = false;
        recorderRef.current?.cancel();
        setQuestionFromAssistantText(responseText);

        const completed =
          message.status === "completed" ||
          message.state === "completed" ||
          message.state === "ended";

        if (completed) {
          interviewCompletedRef.current = true;
          void unlockInterviewAudio()
            .catch(() => undefined)
            .finally(() => {
              void queueSpeak(responseText, "completed", speechStyle);
            });
          return;
        }

        void unlockInterviewAudio()
          .catch(() => undefined)
          .finally(() => {
            void queueSpeak(responseText, "listening", speechStyle);
          });
        return;
      }

      if (message.type === "error") {
        const msg = message.text ?? "Interview relay error";
        setError(msg);
        setInterviewState("failed");
        isSendingAnswerRef.current = false;
        setIsSendingAnswer(false);
        return;
      }
    },
    [
      queueSpeak,
      sessionId,
      setFillerFromAssistantText,
      setQuestionFromAssistantText,
    ],
  );

  useEffect(() => {
    const relay = getRelay();
    const unsubMessage = relay.onMessage((msg) => handleRelayMessage(msg));
    const unsubConnection = relay.onConnectionChange((connected) => {
      if (isCleaningUpRef.current) {
        return;
      }
      setConnectionState(connected ? "connected" : "disconnected");
      if (
        !connected &&
        interviewStartedRef.current &&
        !interviewCompletedRef.current
      ) {
        setInterviewState("reconnecting");
      }
    });
    return () => {
      unsubMessage();
      unsubConnection();
    };
  }, [getRelay, handleRelayMessage]);

  useEffect(() => {
    isCleaningUpRef.current = false;
    return () => {
      isCleaningUpRef.current = true;
      invalidateSpeechReady();
      stopSpeech();
    };
  }, [invalidateSpeechReady, stopSpeech]);

  useEffect(() => {
    mediaStreamRef.current = mediaStream;
  }, [mediaStream]);

  useEffect(() => {
    if (!speechError) {
      return;
    }
    const timeout = window.setTimeout(() => {
      setError(speechError);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [speechError]);

  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    const timeout = window.setTimeout(() => {
      setPlaybackAudioEl(getPlaybackAudio());
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [getPlaybackAudio, isPlaying]);

  const startAnswerCapture = useCallback((): boolean => {
    if (!mediaStreamRef.current) {
      return false;
    }
    if (isSendingAnswerRef.current) {
      return false;
    }
    if (answerCaptureActiveRef.current) {
      return false;
    }

    try {
      getRecorder().start(mediaStreamRef.current);
      answerCaptureActiveRef.current = true;
      setInterviewState("user_speaking");
      return true;
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Could not start recording.";
      setError(msg);
      return false;
    }
  }, [getRecorder]);

  const sendRecordedAnswer = useCallback(async () => {
    const stream = mediaStreamRef.current;
    const relay = relayRef.current;
    const recorder = recorderRef.current;

    if (!stream || interviewCompletedRef.current) {
      return;
    }
    if (!relay?.isConnected()) {
      setError(
        "Lost connection to interview relay. Please refresh and try again.",
      );
      setInterviewState("listening");
      return;
    }
    if (
      !answerCaptureActiveRef.current ||
      !recorder ||
      isSendingAnswerRef.current
    ) {
      return;
    }

    isSendingAnswerRef.current = true;
    setIsSendingAnswer(true);
    answerCaptureActiveRef.current = false;
    setInterviewState("processing");

    try {
      const blob = await recorder.stop();
      if (blob.size === 0) {
        throw new Error("No microphone audio was captured.");
      }
      const base64 = await blobToBase64(blob);

      relay.sendAudio({
        session_id: sessionId,
        type: "audio",
        data: base64,
        language: "auto",
        candidate_id: candidateIdRef.current ?? undefined,
        candidate_style: "Default",
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to send answer.";
      setError(msg);
      setInterviewState("listening");
      isSendingAnswerRef.current = false;
      setIsSendingAnswer(false);
    }
  }, [sessionId]);

  useEffect(() => {
    sendRecordedAnswerRef.current = sendRecordedAnswer;
  }, [sendRecordedAnswer]);

  useEffect(() => {
    if (interviewState === "listening") {
      const timeout = window.setTimeout(() => {
        invalidateSpeechReady();
        scheduleSpeechReady(700);
      }, 0);
      return () => {
        window.clearTimeout(timeout);
        clearSpeechReadyTimer();
      };
    }
    if (interviewState !== "user_speaking") {
      const timeout = window.setTimeout(() => {
        invalidateSpeechReady();
      }, 0);
      return () => window.clearTimeout(timeout);
    }
    return undefined;
  }, [
    clearSpeechReadyTimer,
    interviewState,
    invalidateSpeechReady,
    scheduleSpeechReady,
  ]);

  useEffect(() => {
    if (!isSendingAnswer) {
      return;
    }
    const timeout = window.setTimeout(() => {
      if (!isSendingAnswerRef.current) {
        return;
      }
      isSendingAnswerRef.current = false;
      setIsSendingAnswer(false);
      setInterviewState("listening");
    }, 90_000);
    return () => window.clearTimeout(timeout);
  }, [isSendingAnswer]);

  const silenceDetectionEnabled =
    audioUnlocked &&
    micEnabled &&
    interviewStarted &&
    speechDetectionReady &&
    !isSendingAnswer &&
    (interviewState === "listening" || interviewState === "user_speaking");

  useSilenceDetection({
    mediaStream,
    enabled: silenceDetectionEnabled,
    silenceDurationMs,
    volumeThreshold: 0.012,
    onSpeechStart: startAnswerCapture,
    onSilenceDetected: () => {
      void sendRecordedAnswerRef.current();
    },
  });

  const audioLevel = useAudioLevel({
    mediaStream,
    playbackAudio: playbackAudioEl,
    enabled:
      audioUnlocked &&
      interviewState !== "idle" &&
      interviewState !== "completed",
    audioUnlocked,
    isPlaybackActive: isPlaying,
  });

  const micAudioLevel = useMicAudioLevel({
    mediaStream,
    enabled:
      audioUnlocked &&
      interviewState !== "idle" &&
      interviewState !== "completed",
    audioUnlocked,
  });

  const preconnect = useCallback(
    async (stream?: MediaStream | null) => {
      if (stream) {
        setMediaStreamState(stream);
        mediaStreamRef.current = stream;
      }
      if (relayRef.current?.isConnected()) {
        setConnectionState("connected");
        return;
      }
      if (connectInFlightRef.current) {
        return;
      }

      connectInFlightRef.current = true;
      setConnectionState("connecting");
      setError(null);

      try {
        await getRelay().connect(RELAY_WS_URL);
        setConnectionState("connected");
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Failed to connect.";
        setError(msg);
        setConnectionState("failed");
      } finally {
        connectInFlightRef.current = false;
      }
    },
    [getRelay],
  );

  const beginInterview = useCallback(async (): Promise<boolean> => {
    if (interviewStartedRef.current) {
      return interviewState !== "failed";
    }
    if (!relayRef.current?.isConnected()) {
      setError("Unable to start interview. Relay is not connected.");
      return false;
    }

    interviewStartedRef.current = true;
    interviewCompletedRef.current = false;
    setInterviewStarted(true);
    setInterviewState("connecting");
    setError(null);

    try {
      const started = await startInterview(sessionId);
      candidateIdRef.current = started.candidate_id ?? null;
      const greeting = (
        started.response ??
        started.first_question ??
        ""
      ).trim();
      if (!greeting) {
        setInterviewState("listening");
        return true;
      }
      setQuestionFromAssistantText(greeting);
      void queueSpeak(greeting, "listening");
      return true;
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to start interview.";
      interviewStartedRef.current = false;
      setInterviewStarted(false);
      setInterviewState("failed");
      setError(msg);
      return false;
    }
  }, [interviewState, queueSpeak, sessionId, setQuestionFromAssistantText]);

  const endInterview = useCallback(
    (reason: EndInterviewReason = "user_clicked_end") => {
      void reason;
      isCleaningUpRef.current = true;
      interviewCompletedRef.current = true;
      stopSpeech();
      relayRef.current?.disconnect();
      relayRef.current = null;
      void endInterviewApi(sessionId).catch(() => undefined);
      setInterviewState("completed");
      setConnectionState("closed");
    },
    [sessionId, stopSpeech],
  );

  const retryConnection = useCallback(async () => {
    connectInFlightRef.current = false;
    setError(null);
    setInterviewState("reconnecting");
    await preconnect(mediaStreamRef.current);
  }, [preconnect]);

  const stopAll = useCallback(() => {
    isCleaningUpRef.current = true;
    stopSpeech();
    relayRef.current?.disconnect();
    relayRef.current = null;
    setMediaStreamState(null);
    setCameraStreamState(null);
    mediaStreamRef.current = null;
    setCurrentQuestion(null);
    setTranscript([]);
    setError(null);
    setInterviewState("idle");
    setConnectionState("closed");
    interviewStartedRef.current = false;
    interviewCompletedRef.current = false;
    candidateIdRef.current = null;
    setInterviewStarted(false);
    invalidateSpeechReady();
    answerCaptureActiveRef.current = false;
    recorderRef.current?.cancel();
    isSendingAnswerRef.current = false;
    setIsSendingAnswer(false);
    speakQueueRef.current = Promise.resolve(true);
    isCleaningUpRef.current = false;
  }, [invalidateSpeechReady, stopSpeech]);

  const setMediaStream = useCallback((stream: MediaStream | null) => {
    setMediaStreamState(stream);
    mediaStreamRef.current = stream;
  }, []);

  const setCameraStream = useCallback((stream: MediaStream | null) => {
    setCameraStreamState(stream);
  }, []);

  useEffect(() => {
    if (!externalMediaStream) {
      return;
    }
    const timeout = window.setTimeout(() => {
      setMediaStreamState(externalMediaStream);
      mediaStreamRef.current = externalMediaStream;
      const videoTracks = externalMediaStream.getVideoTracks();
      if (videoTracks.length > 0) {
        setCameraStreamState(new MediaStream(videoTracks));
      }
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [externalMediaStream]);

  const setMicEnabled = useCallback((enabled: boolean) => {
    setMicEnabledState(enabled);
    const stream = mediaStreamRef.current;
    if (!stream) {
      return;
    }
    for (const track of stream.getAudioTracks()) {
      track.enabled = enabled;
    }
  }, []);

  const sendHeartbeat = useCallback(() => {}, []);

  return {
    sessionId,
    interviewState,
    connectionState,
    currentQuestion,
    currentQuestionId: currentQuestion?.questionId ?? null,
    error,
    isSpeaking: isPlaying,
    mediaStream,
    cameraStream,
    micEnabled,
    transcript,
    audioLevel,
    micAudioLevel,
    playbackAudio: playbackAudioEl,
    preconnect,
    beginInterview,
    setMicEnabled,
    sendHeartbeat,
    endInterview,
    retryConnection,
    stopAll,
    setCameraStream,
    setMediaStream,
  };
}
