/* Bewegung nach Apples "Fluid Interfaces": Federn, Schwung und unterbrechbare Gesten. */

export const reducedMotion = (): boolean => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Sanftes Scrollen nur, wenn das Gerät Bewegung nicht reduzieren soll. */
export const scrollBehavior = (): ScrollBehavior => (reducedMotion() ? 'auto' : 'smooth');

/** Wie weit ein Wisch mit dieser Geschwindigkeit (px/s) noch ausrollen würde. */
export function project(velocity: number, decelerationRate = 0.998): number {
  return (velocity / 1000) * decelerationRate / (1 - decelerationRate);
}

/** Weicher Rand: je weiter darüber hinaus, desto weniger folgt das Element. */
export function rubberband(overshoot: number, dimension: number, constant = 0.55): number {
  return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
}

interface SpringOptions {
  from: number;
  to: number;
  velocity?: number; // px/s
  damping?: number; // Dämpfungsgrad: 1 = kein Nachschwingen
  response?: number; // Sekunden
  onUpdate: (value: number) => void;
  onDone?: () => void;
}

/** Feder, die die Geschwindigkeit der Geste übernimmt. Rückgabe: anhalten. */
export function spring({ from, to, velocity = 0, damping = 1, response = 0.3, onUpdate, onDone }: SpringOptions): () => void {
  const stiffness = (2 * Math.PI / response) ** 2;
  const friction = (4 * Math.PI * damping) / response;
  let x = from, v = velocity, last = performance.now(), frame = 0;
  const step = (now: number) => {
    let rest = Math.min((now - last) / 1000, 0.064);
    last = now;
    while (rest > 0) { // kleine Teilschritte, damit die Feder stabil bleibt
      const dt = Math.min(rest, 0.004);
      v += (-stiffness * (x - to) - friction * v) * dt;
      x += v * dt;
      rest -= dt;
    }
    if (Math.abs(x - to) < 0.5 && Math.abs(v) < 20) { onUpdate(to); onDone?.(); return; }
    onUpdate(x);
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}
