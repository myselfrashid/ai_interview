"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSpeech } from "@/hooks/useSpeech";
import { MockWebRTCClient } from "../services/mockWebRTCClient";
import type { TranscriptMessage } from "../types/transcript.types";
import {
  createClientEvent,
  type ConnectionState,
  type EndInterviewReason,
  type InterviewQuestion,
  type InterviewServerEvent,
  type InterviewState,
} from "../types/interview.types";
import { useAudioLevel } from "./useAudioLevel";
import { useMicAudioLevel } from "./useMicAudioLevel";
import { useSilenceDetection } from "./useSilenceDetection";

const DEFAULT_HEARTBEAT_INTERVAL_MS = 15_000;

export type UseMockWebRTCInterviewOptions = {
  sessionId: string;
  autoStart?: boolean;
  heartbeatIntervalMs?: number;
  silenceDurationMs?: number;
  /** External combined media stream from permission gate */
  externalMediaStream?: MediaStream | null;
  /** Set true after user gesture unlock on gate Continue */
  audioUnlocked?: boolean;
};

export type UseMockWebRTCInterviewResult = {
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

  preconnect: () => Promise<void>;
  beginInterview: () => void;
  setMicEnabled: (enabled: boolean) => void;
  sendHeartbeat: () => void;
  endInterview: (reason?: EndInterviewReason) => void;
  retryConnection: () => Promise<void>;
  stopAll: () => void;
  setCameraStream: (stream: MediaStream | null) => void;
  setMediaStream: (stream: MediaStream | null) => void;
};

export function useMockWebRTCInterview({
  sessionId,
  autoStart = false,
  heartbeatIntervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS,
  silenceDurationMs = 3000,
  externalMediaStream = null,
  audioUnlocked = false,
}: UseMockWebRTCInterviewOptions): UseMockWebRTCInterviewResult {
  const clientRef = useRef<MockWebRTCClient | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const interviewStateRef = useRef<InterviewState>("idle");
  const answerStartedForQuestionIdRef = useRef<string | null>(null);
  const autoStartRanRef = useRef(false);
  const isCleaningUpRef = useRef(false);
  const hasStartedInterviewRef = useRef(false);
  const preconnectRanRef = useRef(false);

  const [interviewState, setInterviewState] = useState<InterviewState>("idle");
  const [connectionState, setConnectionState] = useState<ConnectionState>("idle");
  const [currentQuestion, setCurrentQuestion] = useState<InterviewQuestion | null>(null);
  const currentQuestionRef = useRef<InterviewQuestion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mediaStream, setMediaStreamState] = useState<MediaStream | null>(null);
  mediaStreamRef.current = mediaStream;
  const [cameraStream, setCameraStreamState] = useState<MediaStream | null>(null);
  const [micEnabled, setMicEnabledState] = useState(true);
  const [transcript, setTranscript] = useState<TranscriptMessage[]>([]);
  const [playbackAudioEl, setPlaybackAudioEl] = useState<HTMLAudioElement | null>(
    null,
  );

  const {
    isPlaying,
    speak,
    cancel: stopSpeech,
    error: speechError,
    getPlaybackAudio,
  } = useSpeech();

  const updateInterviewState = useCallback((state: InterviewState) => {
    interviewStateRef.current = state;
    setInterviewState(state);
  }, []);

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

  const getClient = useCallback((): MockWebRTCClient => {
    if (!clientRef.current) {
      clientRef.current = new MockWebRTCClient();
    }
    return clientRef.current;
  }, []);

  const stopHeartbeat = useCallback(() => {
    if (heartbeatRef.current) {
      clearInterval(heartbeatRef.current);
      heartbeatRef.current = null;
    }
  }, []);

  const sendHeartbeat = useCallback(() => {
    const client = clientRef.current;
    if (!client || client.getConnectionState() !== "connected") {
      return;
    }
    client.sendEvent(
      createClientEvent({
        type: "heartbeat",
        sessionId,
        payload: { state: interviewStateRef.current },
      }),
    );
  }, [sessionId]);

  const startHeartbeat = useCallback(() => {
    stopHeartbeat();
    heartbeatRef.current = setInterval(() => {
      sendHeartbeat();
    }, heartbeatIntervalMs);
  }, [heartbeatIntervalMs, sendHeartbeat, stopHeartbeat]);

  const setMediaStream = useCallback((stream: MediaStream | null) => {
    setMediaStreamState(stream);
  }, []);

  const setCameraStream = useCallback((stream: MediaStream | null) => {
    setCameraStreamState(stream);
  }, []);

  useEffect(() => {
    if (externalMediaStream) {
      setMediaStreamState(externalMediaStream);
      const videoTracks = externalMediaStream.getVideoTracks();
      if (videoTracks.length > 0) {
        setCameraStreamState(new MediaStream(videoTracks));
      }
    }
  }, [externalMediaStream]);

  const setMicEnabled = useCallback((enabled: boolean) => {
    setMicEnabledState(enabled);
    const stream = mediaStream;
    if (stream) {
      for (const track of stream.getAudioTracks()) {
        track.enabled = enabled;
      }
    }
  }, [mediaStream]);

  const cleanupSession = useCallback(
    (options?: { closeClient?: boolean; stopTracks?: boolean }) => {
      isCleaningUpRef.current = true;
      stopHeartbeat();
      stopSpeech();

      if (options?.stopTracks !== false) {
        const stream = mediaStreamRef.current;
        if (stream) {
          for (const track of stream.getTracks()) {
            track.stop();
          }
        }
        setMediaStreamState(null);
        setCameraStreamState(null);
        mediaStreamRef.current = null;
      }

      answerStartedForQuestionIdRef.current = null;
      hasStartedInterviewRef.current = false;

      if (options?.closeClient !== false) {
        clientRef.current?.close();
        clientRef.current = null;
        setConnectionState("closed");
        preconnectRanRef.current = false;
      }

      isCleaningUpRef.current = false;
    },
    [stopHeartbeat, stopSpeech],
  );

  const handleInterviewCompleted = useCallback(() => {
    updateInterviewState("completed");
    stopHeartbeat();
    stopSpeech();
    cleanupSession({ closeClient: true, stopTracks: true });
  }, [cleanupSession, stopHeartbeat, stopSpeech, updateInterviewState]);

  const handleServerEventRef = useRef<(event: InterviewServerEvent) => Promise<void>>(
    async () => {},
  );

  const handleServerEvent = useCallback(
    async (event: InterviewServerEvent) => {
      switch (event.type) {
        case "interview_started":
          updateInterviewState("connected");
          break;

        case "ai_question": {
          const question: InterviewQuestion = {
            questionId: event.payload.questionId,
            questionNumber: event.payload.questionNumber,
            questionText: event.payload.questionText,
          };
          setCurrentQuestion(question);
          currentQuestionRef.current = question;
          answerStartedForQuestionIdRef.current = null;
          appendTranscript("assistant", event.payload.questionText);
          updateInterviewState("ai_speaking");

          try {
            await speak(event.payload.questionText);
            setPlaybackAudioEl(getPlaybackAudio());
            if (!isCleaningUpRef.current) {
              updateInterviewState("listening");
            }
          } catch (speakErr: unknown) {
            const msg =
              speakErr instanceof Error ? speakErr.message : "Text-to-speech failed.";
            setError(msg);
            updateInterviewState("failed");
          }
          break;
        }

        case "ai_speaking_started":
          updateInterviewState("ai_speaking");
          break;

        case "ai_speaking_ended":
          if (interviewStateRef.current === "ai_speaking") {
            updateInterviewState("listening");
          }
          break;

        case "processing_answer":
          updateInterviewState("processing");
          break;

        case "next_question_ready":
          updateInterviewState("processing");
          break;

        case "reconnect_success":
          updateInterviewState("connected");
          break;

        case "interview_completed":
          handleInterviewCompleted();
          break;

        case "error":
          setError(event.payload.message);
          updateInterviewState("failed");
          break;

        default: {
          const _exhaustive: never = event;
          void _exhaustive;
        }
      }
    },
    [
      appendTranscript,
      getPlaybackAudio,
      handleInterviewCompleted,
      speak,
      updateInterviewState,
    ],
  );

  useEffect(() => {
    handleServerEventRef.current = handleServerEvent;
  }, [handleServerEvent]);

  useEffect(() => {
    const client = getClient();

    const unsubEvent = client.onEvent((event) => {
      void handleServerEventRef.current(event);
    });

    const unsubConnection = client.onConnectionStateChange((state) => {
      setConnectionState(state);

      if (state === "disconnected" && !isCleaningUpRef.current) {
        updateInterviewState("reconnecting");
        stopHeartbeat();
      }

      if (state === "failed" && !isCleaningUpRef.current) {
        updateInterviewState("failed");
        stopHeartbeat();
      }
    });

    return () => {
      unsubEvent();
      unsubConnection();
    };
  }, [getClient, stopHeartbeat, updateInterviewState]);

  useEffect(() => {
    return () => {
      cleanupSession({ closeClient: true, stopTracks: true });
    };
  }, [cleanupSession]);

  useEffect(() => {
    if (speechError) {
      setError(speechError);
    }
  }, [speechError]);

  useEffect(() => {
    if (isPlaying) {
      setPlaybackAudioEl(getPlaybackAudio());
    }
  }, [getPlaybackAudio, isPlaying]);

  const sendUserAnswerStarted = useCallback(
    (questionId: string) => {
      if (answerStartedForQuestionIdRef.current === questionId) {
        return;
      }
      answerStartedForQuestionIdRef.current = questionId;

      clientRef.current?.sendEvent(
        createClientEvent({
          type: "user_answer_started",
          sessionId,
          payload: { questionId },
        }),
      );
    },
    [sessionId],
  );

  const sendUserAnswerCompleted = useCallback(
    (questionId: string) => {
      appendTranscript(
        "user",
        "Your response was recorded. Thank you for your answer.",
      );
      clientRef.current?.sendEvent(
        createClientEvent({
          type: "user_answer_completed",
          sessionId,
          payload: {
            questionId,
            silenceDurationMs,
          },
        }),
      );
      updateInterviewState("processing");
    },
    [appendTranscript, sessionId, silenceDurationMs, updateInterviewState],
  );

  const silenceDetectionEnabled =
    micEnabled &&
    (interviewState === "listening" || interviewState === "user_speaking");

  useSilenceDetection({
    mediaStream,
    enabled: silenceDetectionEnabled,
    silenceDurationMs,
    onSpeechStart: () => {
      const questionId = currentQuestionRef.current?.questionId;
      if (!questionId) {
        return;
      }
      updateInterviewState("user_speaking");
      sendUserAnswerStarted(questionId);
    },
    onSilenceDetected: () => {
      const questionId = currentQuestionRef.current?.questionId;
      if (!questionId) {
        return;
      }
      sendUserAnswerCompleted(questionId);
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

  const preconnect = useCallback(async () => {
    setError(null);

    const existing = clientRef.current;
    if (existing?.getConnectionState() === "connected") {
      setConnectionState("connected");
      return;
    }

    if (existing?.getConnectionState() === "closed") {
      clientRef.current = null;
      preconnectRanRef.current = false;
    }

    if (preconnectRanRef.current) {
      return;
    }
    preconnectRanRef.current = true;

    const client = getClient();
    try {
      await client.connect(sessionId);
      setConnectionState(client.getConnectionState());
    } catch (connectErr: unknown) {
      preconnectRanRef.current = false;
      const msg =
        connectErr instanceof Error ? connectErr.message : "Failed to connect.";
      setError(msg);
      setConnectionState(client.getConnectionState());
    }
  }, [getClient, sessionId]);

  const beginInterview = useCallback(() => {
    if (hasStartedInterviewRef.current) {
      return;
    }
    hasStartedInterviewRef.current = true;
    setError(null);
    updateInterviewState("connecting");

    const client = getClient();
    if (client.getConnectionState() !== "connected") {
      setError("Unable to start video connection. Please refresh and try again.");
      return;
    }

    startHeartbeat();
    client.sendEvent(
      createClientEvent({
        type: "start_interview",
        sessionId,
        payload: {},
      }),
    );
  }, [getClient, sessionId, startHeartbeat]);

  const endInterview = useCallback(
    (reason: EndInterviewReason = "user_clicked_end") => {
      clientRef.current?.sendEvent(
        createClientEvent({
          type: "end_interview",
          sessionId,
          payload: { reason },
        }),
      );
      handleInterviewCompleted();
    },
    [handleInterviewCompleted, sessionId],
  );

  const retryConnection = useCallback(async () => {
    const client = getClient();
    const lastKnownQuestionId = currentQuestion?.questionId;

    updateInterviewState("reconnecting");
    setError(null);

    try {
      await client.reconnect();
      setConnectionState(client.getConnectionState());
      startHeartbeat();

      client.sendEvent(
        createClientEvent({
          type: "reconnect_attempt",
          sessionId,
          payload: { lastKnownQuestionId },
        }),
      );
    } catch (reconnectErr: unknown) {
      const msg =
        reconnectErr instanceof Error ? reconnectErr.message : "Reconnect failed.";
      setError(msg);
      updateInterviewState("failed");
    }
  }, [
    currentQuestion?.questionId,
    getClient,
    sessionId,
    startHeartbeat,
    updateInterviewState,
  ]);

  const stopAll = useCallback(() => {
    cleanupSession({ closeClient: true, stopTracks: true });
    updateInterviewState("idle");
    setCurrentQuestion(null);
    currentQuestionRef.current = null;
    setTranscript([]);
    setError(null);
    setConnectionState("closed");
    preconnectRanRef.current = false;
  }, [cleanupSession, updateInterviewState]);

  useEffect(() => {
    if (!autoStart || autoStartRanRef.current) {
      return;
    }
    autoStartRanRef.current = true;
    void preconnect().then(() => beginInterview());
  }, [autoStart, beginInterview, preconnect]);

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
