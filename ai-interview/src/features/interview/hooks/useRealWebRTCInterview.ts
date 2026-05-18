"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RealWebRTCClient } from "../services/realWebRTCClient";
import type {
  ConnectionState,
  EndInterviewReason,
  InterviewClientEvent,
  InterviewQuestion,
  InterviewServerEvent,
  InterviewState,
} from "../types/interview.types";
import type { SignalingConfig } from "../types/webrtc.types";
import { useMicrophone } from "./useMicrophone";

export type UseRealWebRTCInterviewOptions = {
  sessionId: string;
  autoStart?: boolean;
  heartbeatIntervalMs?: number;
  iceServers?: RTCIceServer[];
  signalingConfig?: SignalingConfig;
  lastKnownQuestionId?: string | null;
};

export type UseRealWebRTCInterviewResult = {
  sessionId: string;
  interviewState: InterviewState;
  connectionState: ConnectionState;
  dataChannelState: RTCDataChannelState | "not-created";
  currentQuestion: InterviewQuestion | null;
  currentQuestionId: string | null;
  error: string | null;
  mediaStream: MediaStream | null;
  microphonePermissionState: "idle" | "requesting" | "granted" | "denied" | "error";
  startInterview: () => Promise<void>;
  sendEvent: (event: InterviewClientEvent) => void;
  sendAnswerStarted: (questionId: string) => void;
  sendAnswerCompleted: (questionId: string, silenceDurationMs?: number) => void;
  endInterview: (reason?: EndInterviewReason) => void;
  retryConnection: () => Promise<void>;
  stopAll: () => void;
};

const DEFAULT_HEARTBEAT_INTERVAL_MS = 15_000;
const DEFAULT_SILENCE_DURATION_MS = 3000;

function createClientEvent<T extends InterviewClientEvent>(
  event: Omit<T, "timestamp"> & { timestamp?: string },
): T {
  return {
    ...event,
    timestamp: event.timestamp ?? new Date().toISOString(),
  } as T;
}

function isUnrecoverableErrorCode(code: string): boolean {
  return [
    "UNRECOVERABLE",
    "INTERVIEW_NOT_FOUND",
    "SESSION_EXPIRED",
    "AUTH_REQUIRED",
    "PERMISSION_DENIED",
  ].includes(code);
}

/*
const {
  interviewState,
  connectionState,
  currentQuestion,
  startInterview,
  sendAnswerStarted,
  sendAnswerCompleted,
  endInterview,
  retryConnection,
} = useRealWebRTCInterview({
  sessionId,
  autoStart: true,
});
*/
export function useRealWebRTCInterview({
  sessionId,
  autoStart = false,
  heartbeatIntervalMs = DEFAULT_HEARTBEAT_INTERVAL_MS,
  iceServers,
  signalingConfig,
  lastKnownQuestionId = null,
}: UseRealWebRTCInterviewOptions): UseRealWebRTCInterviewResult {
  const {
    mediaStream,
    permissionState: microphonePermissionState,
    error: microphoneError,
    requestMicrophone,
    stopMicrophone,
  } = useMicrophone();

  const clientRef = useRef<RealWebRTCClient | null>(null);
  const heartbeatTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startInFlightRef = useRef<Promise<void> | null>(null);
  const currentQuestionIdRef = useRef<string | null>(null);
  const interviewStateRef = useRef<InterviewState>("idle");
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const unsubscriptionsRef = useRef<(() => void)[]>([]);

  const [interviewState, setInterviewState] =
    useState<InterviewState>("idle");
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("idle");
  const [dataChannelState, setDataChannelState] = useState<
    RTCDataChannelState | "not-created"
  >("not-created");
  const [currentQuestion, setCurrentQuestion] =
    useState<InterviewQuestion | null>(null);
  const [currentQuestionId, setCurrentQuestionId] = useState<string | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  const setInterviewStateSafely = useCallback((state: InterviewState) => {
    interviewStateRef.current = state;
    setInterviewState(state);
  }, []);

  const clearHeartbeat = useCallback(() => {
    if (heartbeatTimerRef.current) {
      clearInterval(heartbeatTimerRef.current);
      heartbeatTimerRef.current = null;
    }
  }, []);

  const getClient = useCallback(() => {
    if (!clientRef.current) {
      clientRef.current = new RealWebRTCClient({
        iceServers,
        signalingConfig,
      });
    }
    return clientRef.current;
  }, [iceServers, signalingConfig]);

  const sendEvent = useCallback((event: InterviewClientEvent) => {
    clientRef.current?.sendEvent(event);
  }, []);

  const startHeartbeat = useCallback(() => {
    clearHeartbeat();
    heartbeatTimerRef.current = setInterval(() => {
      const state = interviewStateRef.current;
      if (
        state === "completed" ||
        state === "failed" ||
        clientRef.current?.getConnectionState() === "closed"
      ) {
        clearHeartbeat();
        return;
      }

      try {
        clientRef.current?.sendEvent(
          createClientEvent({
            type: "heartbeat",
            sessionId,
            payload: { state },
          }),
        );
      } catch (heartbeatError: unknown) {
        setError(
          heartbeatError instanceof Error
            ? heartbeatError.message
            : "Failed to send heartbeat.",
        );
      }
    }, heartbeatIntervalMs);
  }, [clearHeartbeat, heartbeatIntervalMs, sessionId]);

  const cleanupClientSubscriptions = useCallback(() => {
    for (const unsubscribe of unsubscriptionsRef.current) {
      unsubscribe();
    }
    unsubscriptionsRef.current = [];
  }, []);

  const handleServerEvent = useCallback(
    (event: InterviewServerEvent) => {
      if (event.sessionId !== sessionId) {
        return;
      }

      switch (event.type) {
        case "interview_started":
          setInterviewStateSafely("connected");
          break;

        case "ai_question": {
          const question: InterviewQuestion = {
            questionId: event.payload.questionId,
            questionNumber: event.payload.questionNumber,
            questionText: event.payload.questionText,
          };
          currentQuestionIdRef.current = question.questionId;
          setCurrentQuestionId(question.questionId);
          setCurrentQuestion(question);
          setInterviewStateSafely("ai_speaking");
          break;
        }

        case "ai_speaking_started":
          currentQuestionIdRef.current = event.payload.questionId;
          setCurrentQuestionId(event.payload.questionId);
          setInterviewStateSafely("ai_speaking");
          break;

        case "ai_speaking_ended":
          currentQuestionIdRef.current = event.payload.questionId;
          setCurrentQuestionId(event.payload.questionId);
          setInterviewStateSafely("listening");
          break;

        case "processing_answer":
          currentQuestionIdRef.current = event.payload.questionId;
          setCurrentQuestionId(event.payload.questionId);
          setInterviewStateSafely("processing");
          break;

        case "next_question_ready":
          setInterviewStateSafely("processing");
          break;

        case "reconnect_success":
          currentQuestionIdRef.current =
            event.payload.resumeFromQuestionId ??
            event.payload.resumedQuestionId ??
            currentQuestionIdRef.current;
          setCurrentQuestionId(currentQuestionIdRef.current);
          setInterviewStateSafely("listening");
          break;

        case "interview_completed":
          setInterviewStateSafely("completed");
          clearHeartbeat();
          clientRef.current?.close();
          stopMicrophone();
          break;

        case "error":
          setError(event.payload.message);
          if (isUnrecoverableErrorCode(event.payload.code)) {
            setInterviewStateSafely("failed");
            clearHeartbeat();
          }
          break;

        default: {
          const _exhaustive: never = event;
          void _exhaustive;
        }
      }
    },
    [clearHeartbeat, sessionId, setInterviewStateSafely, stopMicrophone],
  );

  const subscribeClient = useCallback(
    (client: RealWebRTCClient) => {
      cleanupClientSubscriptions();
      unsubscriptionsRef.current = [
        client.onEvent(handleServerEvent),
        client.onConnectionStateChange((state) => {
          setConnectionState(state);
          if (state === "connecting") {
            setInterviewStateSafely("connecting");
          }
          if (state === "reconnecting") {
            setInterviewStateSafely("reconnecting");
          }
          if (state === "failed") {
            setInterviewStateSafely("failed");
          }
        }),
        client.onDataChannelStateChange((state) => {
          setDataChannelState(state);
        }),
      ];
    },
    [
      cleanupClientSubscriptions,
      handleServerEvent,
      setInterviewStateSafely,
    ],
  );

  const startInterview = useCallback(async () => {
    if (startInFlightRef.current) {
      return startInFlightRef.current;
    }

    const startPromise = (async () => {
      setError(null);
      setInterviewStateSafely("connecting");
      setConnectionState("connecting");

      const stream = mediaStreamRef.current ?? (await requestMicrophone());
      if (!stream) {
        throw new Error("Microphone permission is required to start interview.");
      }
      mediaStreamRef.current = stream;

      const client = getClient();
      subscribeClient(client);
      await client.connect({ sessionId, mediaStream: stream });

      client.sendEvent(
        createClientEvent({
          type: "start_interview",
          sessionId,
          payload: {},
        }),
      );
      startHeartbeat();
    })();

    startInFlightRef.current = startPromise;
    try {
      await startPromise;
    } catch (startError: unknown) {
      const message =
        startError instanceof Error
          ? startError.message
          : "Failed to start WebRTC interview.";
      setError(message);
      setInterviewStateSafely("failed");
      setConnectionState("failed");
      throw startError;
    } finally {
      startInFlightRef.current = null;
    }
  }, [
    getClient,
    requestMicrophone,
    sessionId,
    setInterviewStateSafely,
    startHeartbeat,
    subscribeClient,
  ]);

  const sendAnswerStarted = useCallback(
    (questionId: string) => {
      sendEvent(
        createClientEvent({
          type: "user_answer_started",
          sessionId,
          payload: { questionId },
        }),
      );
      currentQuestionIdRef.current = questionId;
      setCurrentQuestionId(questionId);
      setInterviewStateSafely("user_speaking");
    },
    [sendEvent, sessionId, setInterviewStateSafely],
  );

  const sendAnswerCompleted = useCallback(
    (questionId: string, silenceDurationMs = DEFAULT_SILENCE_DURATION_MS) => {
      sendEvent(
        createClientEvent({
          type: "user_answer_completed",
          sessionId,
          payload: { questionId, silenceDurationMs },
        }),
      );
      currentQuestionIdRef.current = questionId;
      setCurrentQuestionId(questionId);
      setInterviewStateSafely("processing");
    },
    [sendEvent, sessionId, setInterviewStateSafely],
  );

  const endInterview = useCallback(
    (reason: EndInterviewReason = "user_clicked_end") => {
      try {
        clientRef.current?.sendEvent(
          createClientEvent({
            type: "end_interview",
            sessionId,
            payload: { reason },
          }),
        );
      } catch {
        // The connection may already be gone; local cleanup still matters.
      }

      clearHeartbeat();
      clientRef.current?.close();
      clientRef.current = null;
      cleanupClientSubscriptions();
      stopMicrophone();
      mediaStreamRef.current = null;
      setDataChannelState("not-created");
      setConnectionState("closed");
      setInterviewStateSafely("completed");
    },
    [
      cleanupClientSubscriptions,
      clearHeartbeat,
      sessionId,
      setInterviewStateSafely,
      stopMicrophone,
    ],
  );

  const retryConnection = useCallback(async () => {
    setError(null);
    setInterviewStateSafely("reconnecting");
    setConnectionState("reconnecting");

    const stream = mediaStreamRef.current ?? (await requestMicrophone());
    if (!stream) {
      throw new Error("Microphone permission is required to reconnect.");
    }
    mediaStreamRef.current = stream;

    const client = getClient();
    subscribeClient(client);
    await client.reconnect({
      sessionId,
      mediaStream: stream,
      lastKnownQuestionId:
        lastKnownQuestionId ?? currentQuestionIdRef.current ?? undefined,
    });
    startHeartbeat();
  }, [
    getClient,
    lastKnownQuestionId,
    requestMicrophone,
    sessionId,
    setInterviewStateSafely,
    startHeartbeat,
    subscribeClient,
  ]);

  const stopAll = useCallback(() => {
    clearHeartbeat();
    clientRef.current?.close();
    clientRef.current = null;
    cleanupClientSubscriptions();
    stopMicrophone();
    mediaStreamRef.current = null;
    currentQuestionIdRef.current = null;
    setCurrentQuestionId(null);
    setCurrentQuestion(null);
    setError(null);
    setDataChannelState("not-created");
    setConnectionState("closed");
    setInterviewStateSafely("idle");
  }, [
    cleanupClientSubscriptions,
    clearHeartbeat,
    setInterviewStateSafely,
    stopMicrophone,
  ]);

  useEffect(() => {
    mediaStreamRef.current = mediaStream;
  }, [mediaStream]);

  useEffect(() => {
    if (!microphoneError) {
      return;
    }
    const timeout = window.setTimeout(() => {
      setError(microphoneError);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [microphoneError]);

  useEffect(() => {
    if (!autoStart) {
      return;
    }

    const timeout = window.setTimeout(() => {
      void startInterview();
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [autoStart, startInterview]);

  useEffect(() => {
    return () => {
      clearHeartbeat();
      clientRef.current?.close();
      clientRef.current = null;
      cleanupClientSubscriptions();
      stopMicrophone();
    };
  }, [cleanupClientSubscriptions, clearHeartbeat, stopMicrophone]);

  return {
    sessionId,
    interviewState,
    connectionState,
    dataChannelState,
    currentQuestion,
    currentQuestionId,
    error,
    mediaStream,
    microphonePermissionState,
    startInterview,
    sendEvent,
    sendAnswerStarted,
    sendAnswerCompleted,
    endInterview,
    retryConnection,
    stopAll,
  };
}
