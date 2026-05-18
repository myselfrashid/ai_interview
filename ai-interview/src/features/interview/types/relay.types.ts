export type RelayMessageType = "filler" | "interview_response" | "error" | "heartbeat";

export type RelayInboundMessage = {
  type: RelayMessageType | string;
  text?: string;
  response?: string;
  state?: string;
  status?: string;
  language?: string;
  phase?: string;
  response_style?: string;
  style?: string;
  session_id?: string;
  [key: string]: unknown;
};

export type RelayOutboundAudioMessage = {
  type: "audio";
  session_id: string;
  data: string;
  language?: string;
  candidate_id?: string;
  candidate_style?: string;
};

export type StartInterviewApiResponse = {
  session_id: string;
  candidate_id?: string;
  response?: string;
  first_question?: string;
  status?: string;
  stream_url?: string;
  [key: string]: unknown;
};
