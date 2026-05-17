"use client";

import Modal from "@mui/material/Modal";

type EndInterviewDialogProps = {
  open: boolean;
  onCancel: () => void;
  onLeave: () => void;
};

const EndInterviewDialog = ({
  open,
  onCancel,
  onLeave,
}: EndInterviewDialogProps) => (
  <Modal
    open={open}
    onClose={onCancel}
    className="interview-mui-modal"
    slotProps={{
      backdrop: { className: "interview-mui-modal__backdrop" },
    }}
  >
    <div className="interview-mui-modal__card" role="dialog" aria-modal="true" aria-labelledby="end-interview-title">
      <h2 id="end-interview-title" className="interview-mui-modal__title">
        End interview?
      </h2>
      <p className="interview-mui-modal__body">
        Leaving now will end your interview session. Your progress may not be saved.
      </p>
      <div className="interview-mui-modal__actions">
        <button
          type="button"
          className="interview-mui-modal__btn interview-mui-modal__btn--secondary"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="button"
          className="interview-mui-modal__btn interview-mui-modal__btn--danger"
          onClick={onLeave}
        >
          Leave
        </button>
      </div>
    </div>
  </Modal>
);

export default EndInterviewDialog;
