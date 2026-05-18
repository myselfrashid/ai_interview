import type {
  ConnectionState,
  InterviewClientEvent,
  InterviewServerEvent,
} from "../types/interview.types";
import type {
  ConnectionStateHandler,
  DataChannelStateHandler,
  InterviewEventHandler,
  RealWebRTCClientOptions,
  RealWebRTCConnectParams,
  RealWebRTCReconnectParams,
  QueuedClientEvent,
} from "../types/webrtc.types";
import {
  sendIceCandidateToBackend,
  sendOfferToBackend,
} from "./webrtcSignalingApi";

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
];

const DEFAULT_DATA_CHANNEL_NAME = "interview-events";
const DEFAULT_CONNECTION_TIMEOUT_MS = 15_000;

function isBrowserWebRTCSupported(): boolean {
  return typeof RTCPeerConnection !== "undefined";
}

function createClientEvent<T extends InterviewClientEvent>(
  event: Omit<T, "timestamp"> & { timestamp?: string },
): T {
  return {
    ...event,
    timestamp: event.timestamp ?? new Date().toISOString(),
  } as T;
}

function hasStringKey<T extends string>(
  value: Record<string, unknown>,
  key: T,
): value is Record<string, unknown> & Record<T, string> {
  return typeof value[key] === "string";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isInterviewServerEvent(value: unknown): value is InterviewServerEvent {
  if (!isRecord(value)) {
    return false;
  }
  if (
    !hasStringKey(value, "type") ||
    !hasStringKey(value, "sessionId") ||
    !hasStringKey(value, "timestamp") ||
    !isRecord(value.payload)
  ) {
    return false;
  }

  switch (value.type) {
    case "interview_started":
    case "ai_question":
    case "ai_speaking_started":
    case "ai_speaking_ended":
    case "processing_answer":
    case "next_question_ready":
    case "reconnect_success":
    case "interview_completed":
    case "error":
      return true;
    default:
      return false;
  }
}

function mapPeerConnectionState(state: RTCPeerConnectionState): ConnectionState {
  switch (state) {
    case "new":
      return "idle";
    case "connecting":
      return "connecting";
    case "connected":
      return "connected";
    case "disconnected":
      return "disconnected";
    case "failed":
      return "failed";
    case "closed":
      return "closed";
    default:
      return "failed";
  }
}

export class RealWebRTCClient {
  private readonly iceServers: RTCIceServer[];
  private readonly dataChannelName: string;
  private readonly connectionTimeoutMs: number;
  private readonly signalingConfig: RealWebRTCClientOptions["signalingConfig"];

  private peerConnection: RTCPeerConnection | null = null;
  private dataChannel: RTCDataChannel | null = null;
  private connectionState: ConnectionState = "idle";
  private sessionId: string | null = null;
  private abortController: AbortController | null = null;
  private readonly queuedEvents: QueuedClientEvent[] = [];

  private readonly eventHandlers = new Set<InterviewEventHandler>();
  private readonly connectionStateHandlers = new Set<ConnectionStateHandler>();
  private readonly dataChannelStateHandlers = new Set<DataChannelStateHandler>();

  constructor(options?: RealWebRTCClientOptions) {
    this.iceServers = options?.iceServers ?? DEFAULT_ICE_SERVERS;
    this.dataChannelName =
      options?.dataChannelName ?? DEFAULT_DATA_CHANNEL_NAME;
    this.signalingConfig = options?.signalingConfig;
    this.connectionTimeoutMs =
      options?.connectionTimeoutMs ?? DEFAULT_CONNECTION_TIMEOUT_MS;
  }

  async connect({ sessionId, mediaStream }: RealWebRTCConnectParams): Promise<void> {
    if (!isBrowserWebRTCSupported()) {
      throw new Error("WebRTC is not supported in this browser.");
    }
    if (mediaStream.getAudioTracks().length === 0) {
      throw new Error("A microphone audio track is required for WebRTC.");
    }

    this.closePeerConnectionOnly();
    this.sessionId = sessionId;
    this.abortController = new AbortController();
    this.setConnectionState("connecting");

    const peerConnection = new RTCPeerConnection({
      iceServers: this.iceServers,
    });
    this.peerConnection = peerConnection;

    peerConnection.onconnectionstatechange = () => {
      this.setConnectionState(
        mapPeerConnectionState(peerConnection.connectionState),
      );
    };

    peerConnection.oniceconnectionstatechange = () => {
      if (peerConnection.iceConnectionState === "failed") {
        this.setConnectionState("failed");
      }
      if (peerConnection.iceConnectionState === "disconnected") {
        this.setConnectionState("disconnected");
      }
    };

    peerConnection.onicecandidate = (event) => {
      if (!event.candidate) {
        return;
      }

      if (this.signalingConfig?.iceCandidateUrl) {
        void sendIceCandidateToBackend({
          sessionId,
          candidate: event.candidate.toJSON(),
          signal: this.abortController?.signal,
          config: this.signalingConfig,
        }).catch((error: unknown) => {
          console.warn("[RealWebRTCClient] ICE candidate send failed", error);
        });
        return;
      }

      // TODO: wire trickle ICE once the backend endpoint is finalized.
      console.debug("[RealWebRTCClient] local ICE candidate", event.candidate);
    };

    for (const track of mediaStream.getAudioTracks()) {
      peerConnection.addTrack(track, mediaStream);
    }

    const dataChannel = peerConnection.createDataChannel(this.dataChannelName, {
      ordered: true,
    });
    this.attachDataChannel(dataChannel);

    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);
    const localDescription = peerConnection.localDescription;
    if (!localDescription) {
      throw new Error("WebRTC local description was not created.");
    }

    const answer = await sendOfferToBackend({
      sessionId,
      offer: localDescription,
      signal: this.abortController.signal,
      config: this.signalingConfig,
    });
    await peerConnection.setRemoteDescription(answer);

    await this.waitForDataChannelOpen();
    this.setConnectionState("connected");
  }

  async reconnect({
    sessionId,
    mediaStream,
    lastKnownQuestionId,
  }: RealWebRTCReconnectParams): Promise<void> {
    this.closePeerConnectionOnly();
    this.setConnectionState("reconnecting");
    await this.connect({ sessionId, mediaStream });
    this.sendEvent(
      createClientEvent({
        type: "reconnect_attempt",
        sessionId,
        payload:
          lastKnownQuestionId === undefined
            ? {}
            : { lastKnownQuestionId },
      }),
    );
  }

  sendEvent(event: InterviewClientEvent): void {
    const dataChannel = this.dataChannel;
    if (dataChannel?.readyState === "open") {
      dataChannel.send(JSON.stringify(event));
      return;
    }

    if (
      this.connectionState === "connecting" ||
      this.connectionState === "reconnecting" ||
      dataChannel?.readyState === "connecting"
    ) {
      this.queuedEvents.push(event);
      return;
    }

    const message = `Cannot send "${event.type}" because WebRTC is ${this.connectionState}.`;
    if (this.connectionState === "failed" || this.connectionState === "closed") {
      throw new Error(message);
    }
    console.warn(`[RealWebRTCClient] ${message}`);
  }

  disconnect(): void {
    this.closePeerConnectionOnly();
    this.setConnectionState("disconnected");
  }

  close(): void {
    this.closePeerConnectionOnly();
    this.queuedEvents.length = 0;
    this.setConnectionState("closed");
    this.eventHandlers.clear();
    this.connectionStateHandlers.clear();
    this.dataChannelStateHandlers.clear();
    this.sessionId = null;
  }

  onEvent(callback: InterviewEventHandler): () => void {
    this.eventHandlers.add(callback);
    return () => {
      this.eventHandlers.delete(callback);
    };
  }

  onConnectionStateChange(callback: ConnectionStateHandler): () => void {
    this.connectionStateHandlers.add(callback);
    return () => {
      this.connectionStateHandlers.delete(callback);
    };
  }

  onDataChannelStateChange(callback: DataChannelStateHandler): () => void {
    this.dataChannelStateHandlers.add(callback);
    return () => {
      this.dataChannelStateHandlers.delete(callback);
    };
  }

  getConnectionState(): ConnectionState {
    return this.connectionState;
  }

  getPeerConnection(): RTCPeerConnection | null {
    return this.peerConnection;
  }

  getDataChannel(): RTCDataChannel | null {
    return this.dataChannel;
  }

  private attachDataChannel(dataChannel: RTCDataChannel): void {
    this.dataChannel = dataChannel;
    this.emitDataChannelState(dataChannel.readyState);

    dataChannel.onopen = () => {
      this.emitDataChannelState(dataChannel.readyState);
      this.flushQueuedEvents();
    };

    dataChannel.onclose = () => {
      this.emitDataChannelState(dataChannel.readyState);
    };

    dataChannel.onerror = (event) => {
      console.error("[RealWebRTCClient] data channel error", event);
    };

    dataChannel.onmessage = (event) => {
      void this.handleDataChannelMessage(event.data);
    };
  }

  private async handleDataChannelMessage(data: unknown): Promise<void> {
    const raw = await this.normalizeMessageData(data);
    if (!raw) {
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      console.warn("[RealWebRTCClient] Ignoring invalid data channel JSON.");
      return;
    }

    if (!isInterviewServerEvent(parsed)) {
      console.warn("[RealWebRTCClient] Ignoring malformed interview event.");
      return;
    }

    if (this.sessionId && parsed.sessionId !== this.sessionId) {
      console.warn("[RealWebRTCClient] Ignoring event for another session.");
      return;
    }

    for (const handler of this.eventHandlers) {
      handler(parsed);
    }
  }

  private async normalizeMessageData(data: unknown): Promise<string | null> {
    if (typeof data === "string") {
      return data;
    }
    if (data instanceof Blob) {
      return data.text();
    }
    if (data instanceof ArrayBuffer) {
      return new TextDecoder().decode(data);
    }
    return null;
  }

  private flushQueuedEvents(): void {
    const dataChannel = this.dataChannel;
    if (!dataChannel || dataChannel.readyState !== "open") {
      return;
    }

    while (this.queuedEvents.length > 0) {
      const event = this.queuedEvents.shift();
      if (event) {
        dataChannel.send(JSON.stringify(event));
      }
    }
  }

  private waitForDataChannelOpen(): Promise<void> {
    const dataChannel = this.dataChannel;
    if (!dataChannel) {
      return Promise.reject(new Error("WebRTC data channel was not created."));
    }
    if (dataChannel.readyState === "open") {
      return Promise.resolve();
    }

    return new Promise((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        cleanup();
        reject(new Error("Timed out waiting for WebRTC data channel to open."));
      }, this.connectionTimeoutMs);

      const previousOpen = dataChannel.onopen;
      const previousClose = dataChannel.onclose;
      const previousError = dataChannel.onerror;

      const cleanup = () => {
        window.clearTimeout(timeout);
        dataChannel.onopen = previousOpen;
        dataChannel.onclose = previousClose;
        dataChannel.onerror = previousError;
      };

      dataChannel.onopen = (event) => {
        previousOpen?.call(dataChannel, event);
        cleanup();
        resolve();
      };

      dataChannel.onclose = (event) => {
        previousClose?.call(dataChannel, event);
        cleanup();
        reject(new Error("WebRTC data channel closed before opening."));
      };

      dataChannel.onerror = (event) => {
        previousError?.call(dataChannel, event);
        cleanup();
        reject(new Error("WebRTC data channel failed to open."));
      };
    });
  }

  private closePeerConnectionOnly(): void {
    this.abortController?.abort();
    this.abortController = null;

    if (this.dataChannel) {
      this.dataChannel.onopen = null;
      this.dataChannel.onclose = null;
      this.dataChannel.onerror = null;
      this.dataChannel.onmessage = null;
      if (this.dataChannel.readyState !== "closed") {
        this.dataChannel.close();
      }
      this.emitDataChannelState("closed");
      this.dataChannel = null;
    }

    if (this.peerConnection) {
      this.peerConnection.onconnectionstatechange = null;
      this.peerConnection.oniceconnectionstatechange = null;
      this.peerConnection.onicecandidate = null;
      for (const sender of this.peerConnection.getSenders()) {
        this.peerConnection.removeTrack(sender);
      }
      this.peerConnection.close();
      this.peerConnection = null;
    }
  }

  private setConnectionState(state: ConnectionState): void {
    if (this.connectionState === state) {
      return;
    }
    this.connectionState = state;
    for (const handler of this.connectionStateHandlers) {
      handler(state);
    }
  }

  private emitDataChannelState(state: RTCDataChannelState): void {
    for (const handler of this.dataChannelStateHandlers) {
      handler(state);
    }
  }
}
