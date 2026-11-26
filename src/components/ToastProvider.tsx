"use client";
// App-wide toasts: const { showToast } = useToast(); showToast("Zapisano");
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Toast, ToastContainer } from "react-bootstrap";

type ToastItem = { id: number; message: string; variant: string };
type ToastContextValue = { showToast: (message: string, variant?: string) => void };

const ToastContext = createContext<ToastContextValue | null>(null);

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((message: string, variant = "success") => {
    setToasts((list) => [...list, { id: nextId++, message, variant }]);
  }, []);

  const hide = (id: number) => setToasts((list) => list.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <ToastContainer position="top-end" className="p-3 position-fixed" style={{ zIndex: 1100 }}>
        {toasts.map((t) => (
          <Toast key={t.id} bg={t.variant} onClose={() => hide(t.id)} delay={3000} autohide>
            <Toast.Body className={t.variant === "light" || t.variant === "warning" ? "" : "text-white"}>
              {t.message}
            </Toast.Body>
          </Toast>
        ))}
      </ToastContainer>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside <ToastProvider>");
  return context;
}
