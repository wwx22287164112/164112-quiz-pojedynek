"use client";
// Spinner shown while data is loading.
import { Spinner } from "react-bootstrap";

export default function LoadingState({ text = "Ładowanie..." }: { text?: string }) {
  return (
    <div className="d-flex align-items-center justify-content-center gap-2 py-5" role="status">
      <Spinner animation="border" size="sm" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}
