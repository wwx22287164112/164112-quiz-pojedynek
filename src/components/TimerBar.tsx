"use client";
// Time left for a question as a shrinking bar. The clock runs only in the browser (PLAN section 6);
// onExpire is called once when the time is up. Remount (change `key`) to start again.
import { useEffect, useRef, useState } from "react";
import { ProgressBar } from "react-bootstrap";

type Props = { seconds: number; running: boolean; onExpire: () => void };

export default function TimerBar({ seconds, running, onExpire }: Props) {
  const [deadline] = useState(() => Date.now() + seconds * 1000);
  const [left, setLeft] = useState(seconds * 1000);
  // the latest callback, so the interval below does not restart when the parent re-renders
  const onExpireRef = useRef(onExpire);
  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      const remaining = Math.max(0, deadline - Date.now());
      setLeft(remaining);
      if (remaining === 0) {
        clearInterval(timer);
        onExpireRef.current();
      }
    }, 100);
    return () => clearInterval(timer);
  }, [running, deadline]);

  const percent = (left / (seconds * 1000)) * 100;
  const variant = percent > 50 ? "success" : percent > 20 ? "warning" : "danger";
  return (
    <ProgressBar
      now={percent}
      variant={variant}
      label={`${Math.ceil(left / 1000)} s`}
      aria-label="Pozostały czas"
      style={{ height: "1.5rem" }}
    />
  );
}
