import { MOCK_INTERVIEW_QUESTIONS } from "../data/mockInterviewQuestions";
import {
  createServerEvent,
  type InterviewClientEvent,
  type InterviewServerEvent,
} from "../types/interview.types";

export type MockInterviewBackendOptions = {
  sessionId: string;
  /** Simulated network/processing delay for async backend steps */
  delayMs?: number;
};

export type MockInterviewBackendStatus =
  | "idle"
  | "in_progress"
  | "completed"
  | "error";

type TimerId = ReturnType<typeof setTimeout>;

/**
 * Simulates interview backend signaling over a WebRTC data channel.
 * Replace with real backend handlers when integrating production signaling.
 */
export class MockInterviewBackend {
  private readonly sessionId: string;
  private readonly delayMs: number;
  private currentQuestionIndex = 0;
  private status: MockInterviewBackendStatus = "idle";
  private readonly timers = new Set<TimerId>();
  private readonly listeners = new Set<(event: InterviewServerEvent) => void>();

  constructor(options: MockInterviewBackendOptions) {
    this.sessionId = options.sessionId;
    this.delayMs = options.delayMs ?? 400;
  }

  onEvent(listener: (event: InterviewServerEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  handleClientEvent(event: InterviewClientEvent): void {
    if (this.status === "error") {
      return;
    }

    switch (event.type) {
      case "start_interview":
        this.handleStartInterview();
        break;
      case "heartbeat":
        // Heartbeats are acknowledged implicitly; no server event required in mock.
        break;
      case "user_answer_started":
        break;
      case "user_answer_completed":
        this.handleUserAnswerCompleted(event.payload.questionId);
        break;
      case "end_interview":
        this.handleEndInterview();
        break;
      case "reconnect_attempt":
        this.handleReconnectAttempt(event.payload.lastKnownQuestionId);
        break;
      default: {
        const _exhaustive: never = event;
        void _exhaustive;
      }
    }
  }

  reset(): void {
    this.clearTimers();
    this.currentQuestionIndex = 0;
    this.status = "idle";
  }

  simulateError(code = "MOCK_BACKEND_ERROR", message = "Simulated backend error"): void {
    this.status = "error";
    this.clearTimers();
    this.emit(
      createServerEvent({
        type: "error",
        sessionId: this.sessionId,
        payload: { code, message },
      }),
    );
  }

  destroy(): void {
    this.clearTimers();
    this.listeners.clear();
  }

  getStatus(): MockInterviewBackendStatus {
    return this.status;
  }

  getCurrentQuestionIndex(): number {
    return this.currentQuestionIndex;
  }

  private handleStartInterview(): void {
    if (this.status === "in_progress" || this.status === "completed") {
      return;
    }

    this.status = "in_progress";
    this.currentQuestionIndex = 0;

    this.emit(
      createServerEvent({
        type: "interview_started",
        sessionId: this.sessionId,
        payload: {
          status: "in_progress",
          totalQuestions: MOCK_INTERVIEW_QUESTIONS.length,
        },
      }),
    );

    this.schedule(() => {
      this.emitCurrentQuestion();
    });
  }

  private handleUserAnswerCompleted(questionId: string): void {
    if (this.status !== "in_progress") {
      return;
    }

    const current = MOCK_INTERVIEW_QUESTIONS[this.currentQuestionIndex];
    if (!current || current.questionId !== questionId) {
      return;
    }

    this.emit(
      createServerEvent({
        type: "processing_answer",
        sessionId: this.sessionId,
        payload: {
          questionId,
          message: "Reviewing your answer…",
        },
      }),
    );

    this.schedule(() => {
      const nextIndex = this.currentQuestionIndex + 1;
      const nextQuestion = MOCK_INTERVIEW_QUESTIONS[nextIndex];

      if (nextQuestion) {
        this.emit(
          createServerEvent({
            type: "next_question_ready",
            sessionId: this.sessionId,
            payload: { nextQuestionId: nextQuestion.questionId },
          }),
        );

        this.currentQuestionIndex = nextIndex;
        this.schedule(() => {
          this.emitCurrentQuestion();
        });
      } else {
        this.completeInterview("All questions completed. Thank you for your time.");
      }
    });
  }

  private handleEndInterview(): void {
    this.completeInterview("Interview ended by client.");
  }

  private handleReconnectAttempt(lastKnownQuestionId?: string): void {
    if (this.status === "idle") {
      this.status = "in_progress";
    }

    if (lastKnownQuestionId) {
      const index = MOCK_INTERVIEW_QUESTIONS.findIndex(
        (q) => q.questionId === lastKnownQuestionId,
      );
      if (index >= 0) {
        this.currentQuestionIndex = index;
      }
    }

    this.emit(
      createServerEvent({
        type: "reconnect_success",
        sessionId: this.sessionId,
        payload: {
          status: "in_progress",
          resumeFromQuestionId:
            MOCK_INTERVIEW_QUESTIONS[this.currentQuestionIndex]?.questionId,
          resumedQuestionId:
            MOCK_INTERVIEW_QUESTIONS[this.currentQuestionIndex]?.questionId,
        },
      }),
    );

    this.schedule(() => {
      this.emitCurrentQuestion();
    });
  }

  private emitCurrentQuestion(): void {
    if (this.status !== "in_progress") {
      return;
    }

    const question = MOCK_INTERVIEW_QUESTIONS[this.currentQuestionIndex];
    if (!question) {
      this.completeInterview("Interview completed.");
      return;
    }

    this.emit(
      createServerEvent({
        type: "ai_speaking_started",
        sessionId: this.sessionId,
        payload: { questionId: question.questionId },
      }),
    );

    this.emit(
      createServerEvent({
        type: "ai_question",
        sessionId: this.sessionId,
        payload: {
          questionId: question.questionId,
          questionNumber: question.questionNumber,
          questionText: question.questionText,
        },
      }),
    );

    // Real backend would stream TTS audio; mock signals end of AI turn for clients that listen.
    this.schedule(() => {
      this.emit(
        createServerEvent({
          type: "ai_speaking_ended",
          sessionId: this.sessionId,
          payload: { questionId: question.questionId },
        }),
      );
    }, Math.max(100, this.delayMs / 2));
  }

  private completeInterview(message: string): void {
    this.status = "completed";
    this.clearTimers();
    this.emit(
      createServerEvent({
        type: "interview_completed",
        sessionId: this.sessionId,
        payload: {
          status: "completed",
          message,
        },
      }),
    );
  }

  private emit(event: InterviewServerEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }

  private schedule(fn: () => void, delayMs = this.delayMs): void {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
    }, delayMs);
    this.timers.add(id);
  }

  private clearTimers(): void {
    for (const id of this.timers) {
      clearTimeout(id);
    }
    this.timers.clear();
  }
}

export function createMockInterviewBackend(
  options: MockInterviewBackendOptions,
): MockInterviewBackend {
  return new MockInterviewBackend(options);
}
