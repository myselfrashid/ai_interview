import { create } from "zustand";

export type CreateInterviewPayload = {
  candidate_id: string;
  job_description: string;
  resume: File;
  name: string;
};

export type CreateInterviewApiParams = {
  url: string;
  headers?: HeadersInit;
  signal?: AbortSignal;
  credentials?: RequestCredentials;
};

type CreateInterviewData = unknown;

type CreateInterviewState = {
  loading: boolean;
  error: string | null;
  status: number | null;
  data: CreateInterviewData;
  postCreateInterview: (
    apiParams: CreateInterviewApiParams,
    payload: CreateInterviewPayload,
  ) => Promise<void>;
  resetCreateInterview: () => void;
};

const initialState = {
  loading: false,
  error: null,
  status: null,
  data: null,
} satisfies Pick<CreateInterviewState, "loading" | "error" | "status" | "data">;

const buildFormData = (payload: CreateInterviewPayload): FormData => {
  const formData = new FormData();
  formData.append("candidate_id", payload.candidate_id);
  formData.append("candidate_name", payload.name);
  formData.append("job_description", payload.job_description);
  formData.append("resume_file", payload.resume, payload.resume.name);
  formData.append("name", payload.name);
  formData.append("language", "auto");
  return formData;
};

const parseResponseData = async (response: Response): Promise<unknown> => {
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    return response.json();
  }

  const text = await response.text();
  return text.length > 0 ? text : null;
};

export const useCreateInterviewStore = create<CreateInterviewState>((set) => ({
  ...initialState,

  postCreateInterview: async (apiParams, payload) => {
    set({ loading: true, error: null, status: null, data: null });

    try {
      const response = await fetch(apiParams.url, {
        method: "POST",
        body: buildFormData(payload),
        headers: apiParams.headers,
        signal: apiParams.signal,
        credentials: apiParams.credentials,
      });

      const data = await parseResponseData(response);

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "message" in data &&
          typeof (data as { message: unknown }).message === "string"
            ? (data as { message: string }).message
            : typeof data === "string" && data.length > 0
              ? data
              : response.statusText || "Request failed";

        set({
          loading: false,
          error: message,
          status: response.status,
          data: null,
        });
        return;
      }

      set({
        loading: false,
        error: null,
        status: response.status,
        data,
      });
    } catch (cause) {
      set({
        loading: false,
        error: cause instanceof Error ? cause.message : "Something went wrong",
        status: null,
        data: null,
      });
    }
  },

  resetCreateInterview: () => {
    set(initialState);
  },
}));
