"use client";

import type { TranscriptMessage } from "@/features/interview/types/transcript.types";

type TranscriptionDrawerProps = {
  open: boolean;
  messages: TranscriptMessage[];
  onClose: () => void;
};

const TranscriptionDrawer = ({
  open,
  messages,
  onClose,
}: TranscriptionDrawerProps) => (
  <>
    <div
      className={`interview-drawer__backdrop${open ? " interview-drawer__backdrop--open" : ""}`}
      role="presentation"
      onClick={onClose}
      aria-hidden={!open}
    />
    <aside
      className={`interview-drawer${open ? " interview-drawer--open" : ""}`}
      aria-hidden={!open}
      aria-label="Interview transcription history"
    >
      <header className="interview-drawer__header">
        <h2 className="interview-drawer__title">Transcription</h2>
        <button
          type="button"
          className="interview-drawer__close"
          onClick={onClose}
          aria-label="Close transcription"
        >
          ×
        </button>
      </header>
      <div className="interview-drawer__messages">
        {messages.length === 0 ? (
          <p className="interview-drawer__empty">No messages yet.</p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`interview-drawer__bubble interview-drawer__bubble--${msg.role}`}
            >
              <span className="interview-drawer__role">
                {msg.role === "assistant" ? "Interviewer" : "You"}
              </span>
              <p>{msg.text}</p>
            </div>
          ))
        )}
      </div>
    </aside>
  </>
);

export default TranscriptionDrawer;
