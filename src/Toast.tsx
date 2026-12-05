// Short rubber-stamp messages ("Pack earned") that thump down over the counter and lift off on their own.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

const SHOW_MS = 2600;

type Toast = { id: number; text: string };
const ToastContext = createContext<((text: string) => void) | null>(null);

export const ToastProvider = ({ children }: { children: ReactNode }): React.JSX.Element => {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const nextId = useRef(0);

  const show = useCallback((text: string): void => {
    window.clearTimeout(timer.current);
    nextId.current += 1;
    setToast({ id: nextId.current, text });
    timer.current = window.setTimeout(() => setToast(null), SHOW_MS);
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div role="status" aria-live="polite" className="toast-anchor">
        {toast && <span key={toast.id} className="toast">{toast.text}</span>}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = (): ((text: string) => void) => {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used inside <ToastProvider>');
  return show;
};
