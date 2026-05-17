"use client";

import { useEffect, useState } from "react";
import Modal from "@mui/material/Modal";
import { MIC_IDLE_COUNTDOWN_MS } from "./constants";

type MicIdleDialogProps = {
  open: boolean;
  onImHere: () => void;
  onTimeout: () => void;
};

const MicIdleDialog = ({ open, onImHere, onTimeout }: MicIdleDialogProps) => {
  const [secondsLeft, setSecondsLeft] = useState(
    Math.ceil(MIC_IDLE_COUNTDOWN_MS / 1000),
  );

  useEffect(() => {
    if (!open) {
      setSecondsLeft(Math.ceil(MIC_IDLE_COUNTDOWN_MS / 1000));
      return;
    }

    const started = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - started;
      const remaining = Math.max(
        0,
        Math.ceil((MIC_IDLE_COUNTDOWN_MS - elapsed) / 1000),
      );
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        onTimeout();
      }
    }, 250);

    return () => clearInterval(interval);
  }, [open, onTimeout]);

  return (
    <Modal
      open={open}
      className="interview-mui-modal"
      slotProps={{
        backdrop: { className: "interview-mui-modal__backdrop" },
      }}
    >
      <div
        className="interview-mui-modal__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mic-idle-title"
      >
        <h2 id="mic-idle-title" className="interview-mui-modal__title">
          Are you still there?
        </h2>
        <p className="interview-mui-modal__body">
          Your microphone has been off for a while. The interview will end in{" "}
          <strong>{secondsLeft}</strong> seconds unless you respond.
        </p>
        <div className="interview-mui-modal__actions interview-mui-modal__actions--center">
          <button
            type="button"
            className="home-cta"
            onClick={onImHere}
          >
            I&apos;m here
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default MicIdleDialog;
