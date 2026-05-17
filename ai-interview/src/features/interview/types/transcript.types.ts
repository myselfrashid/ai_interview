export type TranscriptRole = "assistant" | "user";

export type TranscriptMessage = {
  id: string;
  role: TranscriptRole;
  text: string;
  timestamp: string;
};
