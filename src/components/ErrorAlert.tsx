"use client";
// Red alert with an error message and an optional "Spróbuj ponownie" button. Renders nothing for null.
import { Alert, Button } from "react-bootstrap";

type Props = { message: string | null; onRetry?: () => void };

export default function ErrorAlert({ message, onRetry }: Props) {
  if (!message) return null;
  return (
    <Alert variant="danger" className="d-flex align-items-center justify-content-between gap-2">
      <span>{message}</span>
      {onRetry && (
        <Button variant="outline-danger" size="sm" onClick={onRetry}>
          Spróbuj ponownie
        </Button>
      )}
    </Alert>
  );
}
