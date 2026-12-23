import { useRef, type ReactNode } from 'react';
import { useModalMotion } from '../../lib/useModalMotion';
import { createPortal } from 'react-dom';

/** Modal im Original-Markup (.modal/.modal-card). Klick auf den Hintergrund schließt. */
export function Modal({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useModalMotion(ref, { onDismiss: onClose });
  return createPortal(
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="modal fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="modal-card max-w-md w-full max-h-[92vh] overflow-y-auto p-6 space-y-4">
        <div>
          <h3 className="modal-title">{title}</h3>
          <p className="hint mt-1">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
