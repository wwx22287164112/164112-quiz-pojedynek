"use client";
// Calls `callback` every 5 s while `enabled` (PLAN section 8: "Moje gry" and a running game refresh themselves).
import { useEffect } from "react";

const POLL_MS = 5000;

export function usePolling(callback: () => void, enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(callback, POLL_MS);
    return () => clearInterval(timer);
  }, [callback, enabled]);
}
