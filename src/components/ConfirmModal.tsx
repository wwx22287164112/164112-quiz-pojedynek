"use client";
// Confirmation dialog for irreversible actions (delete, surrender, cancel).
import type { ReactNode } from "react";
import { Button, Modal, Spinner } from "react-bootstrap";

type Props = {
  show: boolean;
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: string;
  /** disables the buttons and shows a spinner while the action runs */
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

export default function ConfirmModal({
  show,
  title,
  children,
  confirmLabel = "Potwierdź",
  cancelLabel = "Anuluj",
  confirmVariant = "danger",
  busy = false,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <Modal show={show} onHide={busy ? undefined : onCancel} centered>
      <Modal.Header closeButton={!busy}>
        <Modal.Title>{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>{children}</Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button variant={confirmVariant} onClick={onConfirm} disabled={busy}>
          {busy && <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />}
          {confirmLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
