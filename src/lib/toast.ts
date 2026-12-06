/* Hinweise (Toast) unten am Bildschirm statt Browser-Fenster. Nutzt die .toast-Klassen aus theme.css. */
function stack(): HTMLElement {
  let el = document.getElementById('toast-stack');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast-stack';
    el.className = 'toast-stack';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  return el;
}

export function toast(msg: unknown, opts: { duration?: number; action?: { label: string; run: () => void } } = {}): HTMLElement {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = String(msg);
  if (opts.action) {
    const action = opts.action;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = action.label;
    b.addEventListener('click', () => action.run());
    t.appendChild(b);
  }
  stack().appendChild(t);
  const ms = opts.duration || (opts.action ? 60000 : Math.min(2500 + String(msg).length * 40, 7000));
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
  return t;
}
