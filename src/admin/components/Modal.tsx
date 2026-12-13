// Dialog mit dem Markup des Originals. Wie im Original schließt weder Klick auf den Hintergrund
// noch Escape; am Handy schließt Wischen nach unten (siehe useSwipeToClose in App.tsx).
import type { ReactNode } from 'react';

export function Modal({ children, className = 'max-w-md space-y-5' }: { children: ReactNode; className?: string }) {
  return (
    <div className="modal fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className={`modal-card w-full max-h-[92vh] overflow-y-auto p-6 ${className}`}>{children}</div>
    </div>
  );
}
