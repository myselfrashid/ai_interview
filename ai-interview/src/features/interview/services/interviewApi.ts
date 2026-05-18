import { joinModelServiceUrl } from "@/config/interviewApi";
import type { StartInterviewApiResponse } from "../types/relay.types";

function readErrorMessage(response: Response, data: unknown): string {
  if (typeof data === "object" && data !== null && "error" in data) {
    const error = (data as { error: unknown }).error;
    if (typeof error === "string" && error.trim()) {
      return error;
    }
  }
  return response.statusText || `Request failed (${response.status})`;
}

export async function startInterview(
  sessionId: string,
): Promise<StartInterviewApiResponse> {
  const response = await fetch(
    joinModelServiceUrl(`interviews/${encodeURIComponent(sessionId)}/start`),
    { method: "POST" },
  );

  const data: unknown = await response.json();
  if (!response.ok) {
    throw new Error(readErrorMessage(response, data));
  }

  return data as StartInterviewApiResponse;
}

export async function endInterview(sessionId: string): Promise<unknown> {
  const response = await fetch(
    joinModelServiceUrl(`interviews/${encodeURIComponent(sessionId)}/end`),
    { method: "POST" },
  );

  const data: unknown = await response.json();
  if (!response.ok) {
    throw new Error(readErrorMessage(response, data));
  }

  return data;
}

export async function fetchInterviewReport(sessionId: string): Promise<unknown> {
  const response = await fetch(
    joinModelServiceUrl(`interviews/${encodeURIComponent(sessionId)}/report`),
  );

  const data: unknown = await response.json();
  if (!response.ok) {
    throw new Error(readErrorMessage(response, data));
  }

  return data;
}

