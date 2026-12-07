import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { ToastContext } from "./toastContext";

/** Confirmação visual das operações. Some sozinho; dá para fechar antes. */

let seq = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((t) => t.id !== id));
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
  }, []);

  const push = useCallback(
    (message, variant = "success") => {
      const id = ++seq;
      setToasts((list) => [...list, { id, message, variant }]);
      timers.current.set(id, setTimeout(() => dismiss(id), 4200));
    },
    [dismiss],
  );

  const value = useMemo(
    () => ({
      success: (message) => push(message, "success"),
      error: (message) => push(message, "error"),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end"
      >
        {toasts.map(({ id, message, variant }) => {
          const Icon = variant === "error" ? AlertCircle : CheckCircle2;
          return (
            <div
              key={id}
              className={`pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border px-4 py-3 shadow-lg shadow-slate-900/10 ${
                variant === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              <Icon className="mt-0.5 size-[18px] shrink-0" aria-hidden="true" />
              <p className="flex-1 text-sm font-medium">{message}</p>
              <button
                type="button"
                onClick={() => dismiss(id)}
                aria-label="Fechar aviso"
                className="-m-1 rounded-lg p-1 opacity-70 transition-opacity hover:opacity-100"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
