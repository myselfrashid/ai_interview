import { createMockInterviewBackend, MockInterviewBackend } from "./mockInterviewBackend";
import type {
  ConnectionState,
  InterviewClientEvent,
  InterviewServerEvent,
} from "../types/interview.types";
import { createServerEvent } from "../types/interview.types";

export type MockWebRTCClientOptions = {
  connectionDelayMs?: number;
  backendDelayMs?: number;
};

type Unsubscribe = () => void;

/**
 * Mock WebRTC client: simulates peer connection lifecycle and data-channel event transport.
 * TODO: create RTCPeerConnection with ICE servers from environment/config.
 * TODO: create Data Channel named "interview-events" for InterviewClientEvent / InterviewServerEvent JSON.
 * TODO: add microphone audio track from MediaStream to peer connection senders.
 * TODO: createOffer(), setLocalDescription, and POST offer SDP to signaling server.
 * TODO: receive remote answer SDP, setRemoteDescription on RTCPeerConnection.
 * TODO: handle ICE candidates (trickle or batch) via signaling server.
 */
export class MockWebRTCClient {
  private readonly connectionDelayMs: number;
  private readonly backendDelayMs: number;

  private sessionId: string | null = null;
  private connectionState: ConnectionState = "idle";
  private backend: MockInterviewBackend | null = null;
  private backendUnsubscribe: Unsubscribe | null = null;

  private readonly eventListeners = new Set<(event: InterviewServerEvent) => void>();
  private readonly connectionListeners = new Set<(state: ConnectionState) => void>();

  private connectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(options?: MockWebRTCClientOptions) {
    this.connectionDelayMs = options?.connectionDelayMs ?? 300;
    this.backendDelayMs = options?.backendDelayMs ?? 400;
  }

  async connect(sessionId: string): Promise<void> {
    if (this.connectionState === "closed") {
      throw new Error("MockWebRTCClient is closed");
    }

    this.sessionId = sessionId;
    this.setConnectionState("connecting");

    await this.delay(this.connectionDelayMs);

    if (this.connectionState !== "connecting") {
      return;
    }

    this.startBackend(sessionId);
    this.setConnectionState("connected");
  }

  disconnect(): void {
    this.clearConnectTimers();
    if (this.connectionState === "closed") {
      return;
    }
    this.setConnectionState("disconnected");
    // Backend session is kept for reconnect().
  }

  async reconnect(): Promise<void> {
    if (!this.sessionId) {
      throw new Error("No session to reconnect");
    }
    if (this.connectionState === "closed") {
      throw new Error("MockWebRTCClient is closed");
    }

    this.setConnectionState("reconnecting");
    await this.delay(this.connectionDelayMs);

    if (this.connectionState !== "reconnecting") {
      return;
    }

    if (!this.backend) {
      this.startBackend(this.sessionId);
    }

    this.setConnectionState("connected");
  }

  close(): void {
    this.clearConnectTimers();
    this.teardownBackend();
    this.eventListeners.clear();
    this.connectionListeners.clear();
    this.sessionId = null;
    this.setConnectionState("closed");
  }

  sendEvent(event: InterviewClientEvent): void {
    if (this.connectionState !== "connected") {
      console.warn("[MockWebRTCClient] sendEvent ignored: not connected", event.type);
      return;
    }

    // TODO: serialize event and send over RTCDataChannel "interview-events".
    this.backend?.handleClientEvent(event);
  }

  onEvent(callback: (event: InterviewServerEvent) => void): Unsubscribe {
    this.eventListeners.add(callback);
    return () => {
      this.eventListeners.delete(callback);
    };
  }

  onConnectionStateChange(callback: (state: ConnectionState) => void): Unsubscribe {
    this.connectionListeners.add(callback);
    return () => {
      this.connectionListeners.delete(callback);
    };
  }

  simulateDisconnect(): void {
    this.clearConnectTimers();
    if (this.connectionState === "connected" || this.connectionState === "reconnecting") {
      this.setConnectionState("disconnected");
    }
  }

  simulateError(message = "Simulated WebRTC connection error"): void {
    const sessionId = this.sessionId ?? "unknown";
    this.setConnectionState("failed");
    this.emitServerEvent(
      createServerEvent({
        type: "error",
        sessionId,
        payload: {
          code: "MOCK_WEBRTC_ERROR",
          message,
        },
      }),
    );
  }

  /** Simulates a backend/signaling failure for integration tests. */
  simulateBackendError(code?: string, message?: string): void {
    this.backend?.simulateError(code, message);
  }

  getConnectionState(): ConnectionState {
    return this.connectionState;
  }

  private startBackend(sessionId: string): void {
    if (this.backend) {
      return;
    }

    this.backend = createMockInterviewBackend({
      sessionId,
      delayMs: this.backendDelayMs,
    });

    this.backendUnsubscribe = this.backend.onEvent((event) => {
      // TODO: parse JSON from RTCDataChannel message and dispatch InterviewServerEvent.
      this.emitServerEvent(event);
    });
  }

  private teardownBackend(): void {
    this.backendUnsubscribe?.();
    this.backendUnsubscribe = null;
    this.backend?.destroy();
    this.backend = null;
  }

  private emitServerEvent(event: InterviewServerEvent): void {
    for (const listener of this.eventListeners) {
      listener(event);
    }
  }

  private setConnectionState(state: ConnectionState): void {
    if (this.connectionState === state) {
      return;
    }
    this.connectionState = state;
    for (const listener of this.connectionListeners) {
      listener(state);
    }
  }

  private clearConnectTimers(): void {
    if (this.connectTimer) {
      clearTimeout(this.connectTimer);
      this.connectTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.connectTimer = null;
        this.reconnectTimer = null;
        resolve();
      }, ms);
      if (this.connectionState === "reconnecting") {
        this.reconnectTimer = timer;
      } else {
        this.connectTimer = timer;
      }
    });
  }
}
