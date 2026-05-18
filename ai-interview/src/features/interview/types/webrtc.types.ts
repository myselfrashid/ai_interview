import type {
  ConnectionState,
  InterviewClientEvent,
  InterviewServerEvent,
} from "./interview.types";

export type SignalingConfig = {
  offerUrl?: string;
  iceCandidateUrl?: string;
};

export type CreateOfferResponse = {
  type: "answer";
  sdp: string;
};

export type SendOfferParams = {
  sessionId: string;
  offer: RTCSessionDescriptionInit;
  signal?: AbortSignal;
  config?: SignalingConfig;
};

export type SendIceCandidateParams = {
  sessionId: string;
  candidate: RTCIceCandidateInit;
  signal?: AbortSignal;
  config?: SignalingConfig;
};

export type RealWebRTCClientOptions = {
  iceServers?: RTCIceServer[];
  dataChannelName?: string;
  signalingConfig?: SignalingConfig;
  connectionTimeoutMs?: number;
};

export type RealWebRTCConnectParams = {
  sessionId: string;
  mediaStream: MediaStream;
};

export type RealWebRTCReconnectParams = RealWebRTCConnectParams & {
  lastKnownQuestionId?: string;
};

export type InterviewEventHandler = (event: InterviewServerEvent) => void;
export type ConnectionStateHandler = (state: ConnectionState) => void;
export type DataChannelStateHandler = (state: RTCDataChannelState) => void;
export type QueuedClientEvent = InterviewClientEvent;
