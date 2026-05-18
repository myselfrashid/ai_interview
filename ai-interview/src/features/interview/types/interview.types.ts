export type ConnectionState =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "reconnecting"
  | "failed"
  | "closed";

export type InterviewState =
  | "idle"
  | "connecting"
  | "connected"
  | "ai_speaking"
  | "listening"
  | "user_speaking"
  | "processing"
  | "reconnecting"
  | "completed"
  | "failed";

export type InterviewQuestion = {
  questionId: string;
  questionNumber: number;
  questionText: string;
};

export type EndInterviewReason =
  | "user_clicked_end"
  | "timer_ended"
  | "frontend_error"
  | "tab_closed"
  | "connection_lost";

export type InterviewEventBase<
  TType extends string = string,
  TPayload = Record<string, unknown>,
> = {
  type: TType;
  sessionId: string;
  timestamp: string;
  payload: TPayload;
};

// --- Frontend → backend (client) events ---

export type StartInterviewEvent = InterviewEventBase<"start_interview", Record<string, never>>;

export type HeartbeatEvent = InterviewEventBase<
  "heartbeat",
  { state: InterviewState }
>;

export type UserAnswerStartedEvent = InterviewEventBase<
  "user_answer_started",
  { questionId: string }
>;

export type UserAnswerCompletedEvent = InterviewEventBase<
  "user_answer_completed",
  {
    questionId: string;
    silenceDurationMs: number;
  }
>;

export type EndInterviewEvent = InterviewEventBase<
  "end_interview",
  { reason: EndInterviewReason }
>;

export type ReconnectAttemptEvent = InterviewEventBase<
  "reconnect_attempt",
  { lastKnownQuestionId?: string }
>;

export type InterviewClientEvent =
  | StartInterviewEvent
  | HeartbeatEvent
  | UserAnswerStartedEvent
  | UserAnswerCompletedEvent
  | EndInterviewEvent
  | ReconnectAttemptEvent;

export type InterviewClientEventType = InterviewClientEvent["type"];

// --- Backend → frontend (server) events ---

export type InterviewStartedEvent = InterviewEventBase<
  "interview_started",
  {
    status: "in_progress";
    totalQuestions?: number;
  }
>;

export type AiQuestionEvent = InterviewEventBase<
  "ai_question",
  {
    questionId: string;
    questionNumber: number;
    questionText: string;
  }
>;

export type AiSpeakingStartedEvent = InterviewEventBase<
  "ai_speaking_started",
  { questionId: string }
>;

export type AiSpeakingEndedEvent = InterviewEventBase<
  "ai_speaking_ended",
  { questionId: string }
>;

export type ProcessingAnswerEvent = InterviewEventBase<
  "processing_answer",
  {
    questionId: string;
    message: string;
  }
>;

export type NextQuestionReadyEvent = InterviewEventBase<
  "next_question_ready",
  { nextQuestionId: string }
>;

export type ReconnectSuccessEvent = InterviewEventBase<
  "reconnect_success",
  {
    resumeFromQuestionId?: string;
    resumedQuestionId?: string;
    status: "in_progress";
  }
>;

export type InterviewCompletedEvent = InterviewEventBase<
  "interview_completed",
  {
    status: "completed";
    message: string;
  }
>;

export type InterviewErrorEvent = InterviewEventBase<
  "error",
  {
    code: string;
    message: string;
  }
>;

export type InterviewServerEvent =
  | InterviewStartedEvent
  | AiQuestionEvent
  | AiSpeakingStartedEvent
  | AiSpeakingEndedEvent
  | ProcessingAnswerEvent
  | NextQuestionReadyEvent
  | ReconnectSuccessEvent
  | InterviewCompletedEvent
  | InterviewErrorEvent;

export type InterviewServerEventType = InterviewServerEvent["type"];

export function createClientEvent<T extends InterviewClientEvent>(
  event: Omit<T, "timestamp"> & { timestamp?: string },
): T {
  return {
    ...event,
    timestamp: event.timestamp ?? new Date().toISOString(),
  } as T;
}

export function createServerEvent<T extends InterviewServerEvent>(
  event: Omit<T, "timestamp"> & { timestamp?: string },
): T {
  return {
    ...event,
    timestamp: event.timestamp ?? new Date().toISOString(),
  } as T;
}
