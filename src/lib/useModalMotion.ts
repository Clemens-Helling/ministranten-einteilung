import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { project, reducedMotion, rubberband, spring } from './motion';

const isSheet = (): boolean => window.matchMedia('(max-width: 640px)').matches;

interface Options {
  /** Wird aufgerufen, wenn das Sheet nach unten weggewischt wurde. */
  onDismiss: () => void;
  /** true = nur am Griff oben ziehen (Formulare, damit nichts aus Versehen verloren geht). */
  handleOnly?: boolean;
}

/** Sheet am Handy mit dem Finger ziehen, und jeder Dialog verschwindet auf dem Weg, auf dem er kam. */
export function useModalMotion(ref: RefObject<HTMLDivElement | null>, { onDismiss, handleOnly = false }: Options): void {
  const dismiss = useRef(onDismiss);
  useEffect(() => { dismiss.current = onDismiss; });

  // Ausblenden: Beim Schließen läuft eine Kopie des Dialogs aus dem Bild.
  useLayoutEffect(() => {
    const overlay = ref.current;
    if (!overlay) return;
    return () => {
      const card = overlay.querySelector<HTMLElement>('.modal-card');
      const scroll = card?.scrollTop ?? 0;
      const ghost = overlay.cloneNode(true) as HTMLElement;
      queueMicrotask(() => {
        if (overlay.isConnected) return; // nur ein erneuter Effekt-Lauf (StrictMode)
        const ghostCard = ghost.querySelector<HTMLElement>('.modal-card');
        if (!ghostCard || !ghost.animate) return;
        ghost.removeAttribute('id');
        ghost.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
        ghost.querySelectorAll('[name]').forEach((el) => el.removeAttribute('name'));
        ghost.setAttribute('inert', '');
        ghost.setAttribute('aria-hidden', 'true');
        ghost.classList.add('modal-ghost');
        document.body.appendChild(ghost);
        ghostCard.scrollTop = scroll;
        const timing: KeyframeAnimationOptions = { duration: 220, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' };
        if (!reducedMotion()) {
          ghostCard.animate(
            isSheet() ? [{ transform: 'translateY(100%)' }] : [{ transform: 'translateY(8px) scale(0.98)' }],
            timing,
          );
        }
        ghost.animate([{ opacity: 0 }], timing).onfinish = () => ghost.remove();
        setTimeout(() => ghost.remove(), 500);
      });
    };
  }, [ref]);

  // Ziehen: 1:1 am Finger, Schwung entscheidet, jederzeit wieder auffangbar.
  useEffect(() => {
    const overlay = ref.current;
    const card = overlay?.querySelector<HTMLElement>('.modal-card');
    if (!overlay || !card) return;

    let y = 0;
    let stop: (() => void) | null = null;
    let touch: { id: number; x: number; y: number; base: number; dragging: boolean } | null = null;
    let samples: Array<{ t: number; y: number }> = [];
    const dim = getComputedStyle(overlay).backgroundColor.match(/[\d.]+/g)?.map(Number);

    const render = (value: number) => {
      y = value;
      card.style.transform = value ? `translateY(${value}px)` : '';
      // Abdunkelung folgt dem Sheet
      if (dim && dim.length === 4) {
        const rest = Math.max(0, 1 - Math.max(0, value) / card.offsetHeight);
        overlay.style.backgroundColor = `rgba(${dim[0]}, ${dim[1]}, ${dim[2]}, ${dim[3] * rest})`;
      }
    };

    const start = (e: TouchEvent) => {
      if (!isSheet() || e.touches.length !== 1) return;
      const t = e.touches[0];
      const onHandle = t.clientY - card.getBoundingClientRect().top <= 72;
      const moving = y !== 0;
      if (!moving && !onHandle && (handleOnly || card.scrollTop > 0)) return;
      if (!moving && (e.target as Element).closest('input, select, textarea')) return;
      // vom sichtbaren Stand aus weitermachen, auch mitten in einer Animation
      const current = new DOMMatrixReadOnly(getComputedStyle(card).transform).m42;
      stop?.(); stop = null;
      card.style.animation = 'none';
      render(current);
      touch = { id: t.identifier, x: t.clientX, y: t.clientY, base: current, dragging: current !== 0 };
      samples = [{ t: e.timeStamp, y: t.clientY }];
    };

    const move = (e: TouchEvent) => {
      if (!touch) return;
      const t = Array.from(e.touches).find((x) => x.identifier === touch!.id);
      if (!t) return;
      const dx = t.clientX - touch.x, dy = t.clientY - touch.y;
      if (!touch.dragging) {
        // nach unten am oberen Ende: das Scrollen gar nicht erst beginnen lassen
        if (dy > 0 && dy > Math.abs(dx) && card.scrollTop <= 0 && e.cancelable) e.preventDefault();
        if (Math.hypot(dx, dy) < 10) return;
        if (dy <= Math.abs(dx) || card.scrollTop > 0) { touch = null; return; }
        touch.dragging = true;
        touch.y = t.clientY;
      }
      if (e.cancelable) e.preventDefault();
      samples.push({ t: e.timeStamp, y: t.clientY });
      samples = samples.filter((s) => e.timeStamp - s.t <= 100);
      const raw = touch.base + t.clientY - touch.y;
      render(raw >= 0 ? raw : -rubberband(-raw, 120));
    };

    const end = (e: TouchEvent) => {
      if (!touch || !Array.from(e.changedTouches).some((x) => x.identifier === touch!.id)) return;
      touch = null;
      if (y === 0) return;
      const first = samples[0], last = samples[samples.length - 1];
      const fresh = e.timeStamp - last.t < 80 && last.t > first.t;
      const velocity = fresh ? ((last.y - first.y) / (last.t - first.t)) * 1000 : 0;
      const height = card.offsetHeight;
      const away = e.type !== 'touchcancel' && y + project(velocity) > height / 2;
      const done = () => { stop = null; if (away) dismiss.current(); };
      if (reducedMotion()) { render(away ? height : 0); done(); return; }
      stop = spring({
        from: y, to: away ? height + 24 : 0, velocity,
        damping: away ? 1 : 0.8, response: 0.3, onUpdate: render, onDone: done,
      });
    };

    card.addEventListener('touchstart', start, { passive: true });
    card.addEventListener('touchmove', move, { passive: false });
    card.addEventListener('touchend', end);
    card.addEventListener('touchcancel', end);
    return () => {
      stop?.();
      card.removeEventListener('touchstart', start);
      card.removeEventListener('touchmove', move);
      card.removeEventListener('touchend', end);
      card.removeEventListener('touchcancel', end);
    };
  }, [ref, handleOnly]);
}
