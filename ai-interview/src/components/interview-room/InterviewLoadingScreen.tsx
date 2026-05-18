"use client";

import type { LoadingStep } from "@/features/interview/hooks/useInterviewLoadingSteps";
import type { MediaPermissionStatus } from "@/features/interview/hooks/useMediaPermissions";

type InterviewLoadingScreenProps = {
  variant: "gate" | "loading";
  steps: LoadingStep[];
  errorMessage: string | null;
  canContinue: boolean;
  permissionStatus: MediaPermissionStatus;
  onContinue: () => void;
};

const StepIcon = ({ status }: { status: LoadingStep["status"] }) => {
  if (status === "done") {
    return (
      <span className="interview-loading__icon interview-loading__icon--done" aria-hidden>
        <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
          <circle cx="11" cy="11" r="11" fill="currentColor" />
          <path
            d="M6.5 11.2l2.8 2.8 6.2-6.4"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="interview-loading__check-mark"
          />
        </svg>
      </span>
    );
  }

  if (status === "active") {
    return (
      <span
        className="interview-loading__icon interview-loading__icon--spinner"
        aria-hidden
      />
    );
  }

  return (
    <span className="interview-loading__icon interview-loading__icon--pending" aria-hidden />
  );
};

const InterviewLoadingScreen = ({
  variant,
  steps,
  errorMessage,
  canContinue,
  permissionStatus,
  onContinue,
}: InterviewLoadingScreenProps) => {
  const isRequesting = permissionStatus === "requesting";
  const showContinue = variant === "gate";

  return (
    <div className="interview-loading">
      <div className="interview-loading__content">
      {variant === "gate" ? (
        <h1 className="interview-loading__gate-title">
          Ready to start your interview?
        </h1>
      ) : null}

      {variant === "loading" ? (
        <ul className="interview-loading__list">
          {steps.map((step) => (
            <li
              key={step.id}
              className={`interview-loading__item interview-loading__item--${step.status}`}
            >
              <StepIcon status={step.status} />
              <span className="interview-loading__text">{step.message}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {showContinue ? (
        <div className="interview-loading__footer">
          {errorMessage ? (
            <p className="interview-loading__error" role="alert">
              {errorMessage}
            </p>
          ) : null}
          <button
            type="button"
            className="home-cta"
            disabled={!canContinue || isRequesting}
            onClick={onContinue}
          >
            {isRequesting ? "Allow access…" : "Continue"}
          </button>
        </div>
      ) : null}

      {variant === "loading" && errorMessage ? (
        <p className="interview-loading__error interview-loading__error--loading" role="alert">
          {errorMessage}
        </p>
      ) : null}
      </div>
    </div>
  );
};

export default InterviewLoadingScreen;
