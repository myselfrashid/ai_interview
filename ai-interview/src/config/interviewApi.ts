const trimTrailingSlash = (value: string): string => value.replace(/\/+$/, "");

/** Base URL for the model service (REST). */
export const MODEL_SERVICE_URL = trimTrailingSlash(
  process.env.NEXT_PUBLIC_URL || "http://localhost:18081",
);

/** Relay WebSocket URL for live interview messages. */
export const RELAY_WS_URL =
  process.env.NEXT_PUBLIC_RELAY_WS_URL || "ws://localhost:3003/ws";

/** Join a model-service-relative path against MODEL_SERVICE_URL. */
export function joinModelServiceUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${MODEL_SERVICE_URL}${normalized}`;
}
