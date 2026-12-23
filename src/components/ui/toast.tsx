"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { Icon } from "./icon";

const ToastContext = createContext<(message: string) => void>(() => {});
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((text: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(""), 3500);
  }, []);
  return (
    <ToastContext.Provider value={notify}>
      {children}
      {message && (
        <div className="toast" role="status">
          <Icon name="checkCircle" size={19} />
          <span>{message}</span>
          <button onClick={() => setMessage("")} aria-label="Tutup pemberitahuan">
            <Icon name="x" size={17} />
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}
export function useToast() {
  return useContext(ToastContext);
}
