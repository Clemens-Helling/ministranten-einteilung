// Dialog mit dem Markup des Originals. Wie im Original schließt weder Klick auf den Hintergrund
// noch Escape; am Handy schließt Wischen nach unten am Griff (siehe useModalMotion).
import { useRef, type ReactNode } from 'react';
import { useModalMotion } from '../../lib/useModalMotion';
import { closeModals } from '../data';

export function Modal({ children, className = 'max-w-md space-y-5' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useModalMotion(ref, { onDismiss: closeModals, handleOnly: true });
  return (
    <div ref={ref} role="dialog" aria-modal="true" className="modal fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className={`modal-card w-full max-h-[92vh] overflow-y-auto p-6 ${className}`}>{children}</div>
    </div>
  );
}
