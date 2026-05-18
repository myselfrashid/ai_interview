"use client";

import { useCallback, useId, useRef, useState } from "react";
import InterviewLinkModal from "./InterviewLinkModal";
import {
  buildInterviewUrl,
  RESUME_ACCEPT,
  truncateFileName,
  validateJobPosting,
  validateName,
  validateResumeFile,
} from "./utils";
import { Spinner } from "@/helpers/loader";
import { useCreateInterviewStore } from "@/stores/use-create-interview-store";
import { joinModelServiceUrl } from "@/config/interviewApi";

const JOB_PLACEHOLDER =
  "We're looking for senior frontend developer who can develop our...";

const UploadIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M21 13.5V19.5C21 19.6989 20.921 19.8897 20.7803 20.0303C20.6397 20.171 20.4489 20.25 20.25 20.25H3.75C3.55109 20.25 3.36032 20.171 3.21967 20.0303C3.07902 19.8897 3 19.6989 3 19.5V13.5C3 13.3011 3.07902 13.1103 3.21967 12.9697C3.36032 12.829 3.55109 12.75 3.75 12.75C3.94891 12.75 4.13968 12.829 4.28033 12.9697C4.42098 13.1103 4.5 13.3011 4.5 13.5V18.75H19.5V13.5C19.5 13.3011 19.579 13.1103 19.7197 12.9697C19.8603 12.829 20.0511 12.75 20.25 12.75C20.4489 12.75 20.6397 12.829 20.7803 12.9697C20.921 13.1103 21 13.3011 21 13.5ZM12.5306 2.46996C12.461 2.40023 12.3783 2.34491 12.2872 2.30717C12.1962 2.26943 12.0986 2.25 12 2.25C11.9014 2.25 11.8038 2.26943 11.7128 2.30717C11.6217 2.34491 11.539 2.40023 11.4694 2.46996L7.71938 6.21996C7.64969 6.28965 7.59442 6.37237 7.55671 6.46342C7.51899 6.55446 7.49958 6.65204 7.49958 6.75059C7.49958 6.84914 7.51899 6.94672 7.55671 7.03776C7.59442 7.12881 7.64969 7.21153 7.71938 7.28122C7.78906 7.3509 7.87178 7.40617 7.96283 7.44389C8.05387 7.4816 8.15145 7.50101 8.25 7.50101C8.34855 7.50101 8.44613 7.4816 8.53717 7.44389C8.62822 7.40617 8.71094 7.3509 8.78063 7.28122L11.25 4.8109V13.5006C11.25 13.6995 11.329 13.8903 11.4697 14.0309C11.6103 14.1716 11.8011 14.2506 12 14.2506C12.1989 14.2506 12.3897 14.1716 12.5303 14.0309C12.671 13.8903 12.75 13.6995 12.75 13.5006V4.8109L15.2194 7.28121C15.3601 7.42194 15.551 7.50101 15.75 7.50101C15.949 7.50101 16.1399 7.42194 16.2806 7.28121C16.4214 7.14048 16.5004 6.94961 16.5004 6.75059C16.5004 6.55157 16.4214 6.36069 16.2806 6.21996L12.5306 2.46996Z" fill="currentColor" />
  </svg>

);

const DeleteIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
    <path
      d="M4.5 4.5l9 9M13.5 4.5l-9 9"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);

const CREATE_INTERVIEW_API_URL =
  process.env.NEXT_PUBLIC_CREATE_INTERVIEW_URL ??
  joinModelServiceUrl("interviews");

const CreateInterview = () => {
  const jobPostingId = useId();
  const resumeId = useId();
  const nameId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loading = useCreateInterviewStore((state) => state.loading);
  const postCreateInterview = useCreateInterviewStore(
    (state) => state.postCreateInterview,
  );

  const [jobPosting, setJobPosting] = useState<string>("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [jobPostingError, setJobPostingError] = useState<string | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [interviewUrl, setInterviewUrl] = useState<string | null>(null);
  const [name, setName] = useState<string>("");
  const [nameError, setNameError] = useState<string | null>(null);

  const handleNameChange = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    setName(event.target.value);
    setNameError(validateName(event.target.value));
  }, []);

  const handleNameBlur = useCallback(() => {
    setNameError(validateName(name));
  }, [name]);

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0] ?? null;
      if (!file) {
        return;
      }
      const error = validateResumeFile(file);
      if (error) {
        setResumeError(error);
        setResumeFile(null);
        event.target.value = "";
        return;
      }
      setResumeFile(file);
      setResumeError(null);
    },
    [],
  );

  const handleDeleteFile = useCallback(
    (event: React.MouseEvent) => {
      event.stopPropagation();
      setResumeFile(null);
      setResumeError(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      openFilePicker();
    },
    [openFilePicker],
  );

  const handleFileRowClick = useCallback(() => {
    if (resumeFile) {
      openFilePicker();
    }
  }, [resumeFile, openFilePicker]);

  const handleJobPostingBlur = useCallback(() => {
    setJobPostingError(validateJobPosting(jobPosting));
  }, [jobPosting]);

  const handleSubmit = useCallback(async () => {
    const nameValidationError = validateName(name);
    if (!jobPosting || !resumeFile) {
      setJobPostingError(jobPosting ? null : "Job posting is required.");
      setResumeError(resumeFile ? null : "Resume is required.");
      setNameError(nameValidationError);
      return;
    }
    const jobError = validateJobPosting(jobPosting);
    const fileError = validateResumeFile(resumeFile);

    setJobPostingError(jobError);
    setResumeError(fileError);
    setNameError(nameValidationError);

    if (jobError || fileError || nameValidationError) {
      return;
    }

    await postCreateInterview(
      { url: CREATE_INTERVIEW_API_URL },
      {
        job_description: jobPosting.trim(),
        resume: resumeFile,
        name: name.trim(),
        candidate_id: crypto.randomUUID(),
      },
    );

    const { data, error: apiError } = useCreateInterviewStore.getState();
    if (apiError) {
      return;
    }

    const sessionId =
      typeof data === "object" &&
        data !== null &&
        "session_id" in data &&
        typeof (data as { session_id: unknown }).session_id === "string"
        ? (data as { session_id: string }).session_id
        : crypto.randomUUID();

    setInterviewUrl(buildInterviewUrl(sessionId));
  }, [jobPosting, resumeFile, name, postCreateInterview]);

  const handleCloseModal = useCallback(() => {
    setInterviewUrl(null);
  }, []);

  return (
    <section className="create-interview">

      <div className="create-interview__content">
        <h1 className="create-interview__heading">
          What role are you hiring for?
        </h1>
        <p className="create-interview__subheading">
          Write the full job posting responsibilities, requirements, and
          qualifications.
        </p>

        <form
          id="create-interview-form"
          className="create-interview__form"
          onSubmit={(event) => event.preventDefault()}
        >
          <div className="create-interview__field">
            <label className="sr-only" htmlFor={jobPostingId}>
              Job posting
            </label>
            <textarea
              id={jobPostingId}
              className={`create-interview__textarea${jobPostingError ? " create-interview__textarea--error" : ""}`}
              placeholder={JOB_PLACEHOLDER}
              value={jobPosting}
              maxLength={1000}
              rows={8}
              aria-invalid={jobPostingError ? true : undefined}
              aria-describedby={
                jobPostingError ? `${jobPostingId}-error` : undefined
              }
              onChange={(event) => {
                setJobPosting(event.target.value);
                if (jobPostingError) {
                  setJobPostingError(validateJobPosting(event.target.value));
                }
              }}
              onBlur={handleJobPostingBlur}
            />
            {jobPostingError ? (
              <p
                id={`${jobPostingId}-error`}
                className="create-interview__error"
                role="alert"
              >
                {jobPostingError}
              </p>
            ) : null}
          </div>
          <div className="create-interview__group">
            <div className="create-interview__field">
              <input
                id={nameId}
                type="text"
                className="create-interview__input"
                placeholder="Enter candidate name"
                value={name}
                onChange={handleNameChange}
                onBlur={handleNameBlur}
              />
              {nameError ? (
                <p
                  id={`${nameId}-error`}
                  className="create-interview__error"
                  role="alert"
                >
                  {nameError}
                </p>
              ) : null}
            </div>
            <div className="create-interview__field">
              <label className="sr-only" htmlFor={resumeId}>
                Resume
              </label>
              <input
                ref={fileInputRef}
                id={resumeId}
                type="file"
                accept={RESUME_ACCEPT}
                className="create-interview__file-input"
                onChange={handleFileChange}
              />
              <div
                className={`create-interview__file-row${resumeError ? " create-interview__file-row--error" : ""}${resumeFile ? " create-interview__file-row--has-file" : ""}`}
                role="button"
                tabIndex={0}
                onClick={resumeFile ? handleFileRowClick : openFilePicker}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    if (resumeFile) {
                      handleFileRowClick();
                    } else {
                      openFilePicker();
                    }
                  }
                }}
                aria-describedby={resumeError ? `${resumeId}-error` : undefined}
              >
                <span className="create-interview__file-icon">
                  <UploadIcon />
                </span>
                <span className="create-interview__file-label">
                  {resumeFile
                    ? truncateFileName(resumeFile.name)
                    : "Upload resume"}
                </span>
                {resumeFile ? (
                  <button
                    type="button"
                    className="create-interview__file-delete"
                    onClick={handleDeleteFile}
                    aria-label="Remove resume and choose another file"
                  >
                    <DeleteIcon />
                  </button>
                ) : null}
              </div>
              <div className="create-interview__file-size-wrap">
                {resumeError ? (
                  <p
                    id={`${resumeId}-error`}
                    className="create-interview__error"
                    role="alert"
                  >
                    {resumeError}
                  </p>
                ) : null}
                <p className="create-interview__file-size">
                  PDF, DOCX (2MB max)
                </p>
              </div>
            </div>
          </div>
        </form>

        <div className="create-interview__submit-wrap">
          <button
            type="button"
            className="home-cta"
            onClick={() => {
              void handleSubmit();
            }}
            disabled={loading}
          >
            {loading ? (
              <>
                Creating
                <Spinner
                  size={10}
                  color="#ffffff"
                  className="create-interview__spinner"
                />
              </>
            ) : (
              "Create Interview"
            )}
          </button>
        </div>
      </div>

      {interviewUrl ? (
        <InterviewLinkModal
          interviewUrl={interviewUrl}
          onClose={handleCloseModal}
        />
      ) : null}
    </section>
  );
};

export default CreateInterview;
