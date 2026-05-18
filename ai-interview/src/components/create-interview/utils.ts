const JOB_POSTING_MIN = 20;
const JOB_POSTING_MAX = 1000;
const NAME_MIN = 3;
const NAME_MAX = 50;
const NAME_PATTERN = /^[a-zA-Z0-9\s.,!?'-]+$/;

const MAX_RESUME_BYTES = 2 * 1024 * 1024;
const ALLOWED_RESUME_EXTENSIONS = [".pdf", ".docx"] as const;
const ALLOWED_RESUME_MIME_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export const validateName = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Name is required.";
  }
  if (trimmed.length < NAME_MIN) {
    return `Name must be at least ${NAME_MIN} characters.`;
  }
  if (trimmed.length > NAME_MAX) {
    return `Name must be at most ${NAME_MAX} characters.`;
  }
  if (!NAME_PATTERN.test(trimmed)) {
    return "Only letters, numbers, spaces, and basic punctuation (.,!?'-) are allowed.";
  }
  return null;
};

export const validateJobPosting = (value: string): string | null => {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Job posting is required.";
  }
  if (trimmed.length < JOB_POSTING_MIN) {
    return `Job posting must be at least ${JOB_POSTING_MIN} characters.`;
  }
  if (trimmed.length > JOB_POSTING_MAX) {
    return `Job posting must be at most ${JOB_POSTING_MAX} characters.`;
  }
  return null;
};

const getFileExtension = (name: string): string => {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot).toLowerCase() : "";
};

export const validateResumeFile = (file: File | null): string | null => {
  if (!file) {
    return "Resume is required.";
  }
  const ext = getFileExtension(file.name);
  if (
    !ALLOWED_RESUME_EXTENSIONS.includes(
      ext as (typeof ALLOWED_RESUME_EXTENSIONS)[number],
    )
  ) {
    return "Only PDF and DOCX files are allowed.";
  }
  if (file.type && !ALLOWED_RESUME_MIME_TYPES.has(file.type)) {
    return "Only PDF and DOCX files are allowed.";
  }
  if (file.size > MAX_RESUME_BYTES) {
    return "File must be 2 MB or smaller.";
  }
  return null;
};

export const truncateFileName = (
  name: string,
  maxLen = 50,
  headLen = 15,
): string => {
  if (name.length <= maxLen) {
    return name;
  }

  const lastDotIndex = name.lastIndexOf(".");

  const hasExtension = lastDotIndex > 0;
  const ext = hasExtension ? name.slice(lastDotIndex) : "";
  const base = hasExtension ? name.slice(0, lastDotIndex) : name;

  const tailLen = maxLen - headLen - ext.length - 1; // 1 for ellipsis

  if (tailLen <= 0) {
    return `${base.slice(0, headLen)}…${ext}`;
  }

  const head = base.slice(0, headLen);
  const tail = base.slice(-tailLen);

  return `${head}…${tail}${ext}`;
};

export const buildInterviewUrl = (sessionId: string): string => {
  if (typeof window === "undefined") {
    return `/interview/${sessionId}`;
  }
  return `${window.location.origin}/interview/${sessionId}`;
};

export const RESUME_ACCEPT = ".pdf,.docx";
