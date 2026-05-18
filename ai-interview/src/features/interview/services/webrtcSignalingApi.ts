import type {
  CreateOfferResponse,
  SendIceCandidateParams,
  SendOfferParams,
  SignalingConfig,
} from "../types/webrtc.types";

function buildDefaultOfferUrl(sessionId: string): string {
  return `/api/interviews/${encodeURIComponent(sessionId)}/webrtc/offer`;
}

function buildDefaultIceCandidateUrl(sessionId: string): string {
  return `/api/interviews/${encodeURIComponent(sessionId)}/webrtc/ice-candidate`;
}

function resolveTemplateUrl(template: string, sessionId: string): string {
  return template.replace(":sessionId", encodeURIComponent(sessionId));
}

function getOfferUrl(config: SignalingConfig | undefined, sessionId: string): string {
  return config?.offerUrl
    ? resolveTemplateUrl(config.offerUrl, sessionId)
    : buildDefaultOfferUrl(sessionId);
}

function getIceCandidateUrl(
  config: SignalingConfig | undefined,
  sessionId: string,
): string {
  return config?.iceCandidateUrl
    ? resolveTemplateUrl(config.iceCandidateUrl, sessionId)
    : buildDefaultIceCandidateUrl(sessionId);
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (typeof data === "object" && data !== null) {
      const maybeError = data as { error?: unknown; message?: unknown };
      if (typeof maybeError.error === "string" && maybeError.error.trim()) {
        return maybeError.error;
      }
      if (typeof maybeError.message === "string" && maybeError.message.trim()) {
        return maybeError.message;
      }
    }
  } catch {
    // Fall back to status text below.
  }

  return response.statusText || `Request failed (${response.status})`;
}

function isCreateOfferResponse(value: unknown): value is CreateOfferResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const data = value as { type?: unknown; sdp?: unknown };
  return data.type === "answer" && typeof data.sdp === "string";
}

export async function sendOfferToBackend({
  sessionId,
  offer,
  signal,
  config,
}: SendOfferParams): Promise<RTCSessionDescriptionInit> {
  if (offer.type !== "offer" || typeof offer.sdp !== "string") {
    throw new Error("A valid WebRTC offer SDP is required.");
  }

  const response = await fetch(getOfferUrl(config, sessionId), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      type: "offer",
      sdp: offer.sdp,
    }),
    signal,
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }

  const data: unknown = await response.json();
  if (!isCreateOfferResponse(data)) {
    throw new Error("Signaling response did not include a valid WebRTC answer.");
  }

  return {
    type: "answer",
    sdp: data.sdp,
  };
}

export async function sendIceCandidateToBackend({
  sessionId,
  candidate,
  signal,
  config,
}: SendIceCandidateParams): Promise<void> {
  const response = await fetch(getIceCandidateUrl(config, sessionId), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ candidate }),
    signal,
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }
}
