/* Gemeinsames Design für Verwaltung und Mini-Seite:
   - Akzentfarbe nach dem Kirchenjahr (liturgische Farbe der aktuellen Zeit)
   - Hell / Dunkel / Automatisch */

// Zum Festlegen einer Farbe: 'jahreskreis' | 'advent' | 'weihnachten' | 'fastenzeit' | 'ostern' | 'pfingsten'
// null = automatisch nach Datum. Zum Ausprobieren geht auch ?saison=ostern an der Adresse.
const FORCE_SEASON: string | null = null;

type RGB = [number, number, number];
const PALETTES: Record<string, { label: string; c: Record<number, RGB> }> = {
  jahreskreis: { label: 'Jahreskreis', c: { 50: [238, 245, 240], 100: [216, 232, 221], 500: [63, 138, 99], 600: [44, 107, 76], 700: [32, 82, 58] } },
  advent: { label: 'Adventszeit', c: { 50: [243, 239, 247], 100: [227, 218, 236], 500: [123, 90, 155], 600: [94, 60, 128], 700: [72, 45, 99] } },
  fastenzeit: { label: 'Fastenzeit', c: { 50: [243, 239, 247], 100: [227, 218, 236], 500: [123, 90, 155], 600: [94, 60, 128], 700: [72, 45, 99] } },
  weihnachten: { label: 'Weihnachtszeit', c: { 50: [251, 239, 238], 100: [244, 216, 214], 500: [194, 73, 63], 600: [165, 50, 41], 700: [130, 38, 31] } },
  ostern: { label: 'Osterzeit', c: { 50: [251, 239, 238], 100: [244, 216, 214], 500: [194, 73, 63], 600: [165, 50, 41], 700: [130, 38, 31] } },
  pfingsten: { label: 'Pfingsten', c: { 50: [251, 239, 238], 100: [244, 216, 214], 500: [194, 73, 63], 600: [165, 50, 41], 700: [130, 38, 31] } },
};

function easter(y: number): Date {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day);
}
function addDays(d: Date, n: number): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
}

function seasonKey(date: Date): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const y = d.getFullYear(), t = d.getTime();
  const christmas = new Date(y, 11, 25);
  const advent4 = addDays(christmas, -(christmas.getDay() === 0 ? 7 : christmas.getDay()));
  const advent1 = addDays(advent4, -21);
  if (t >= addDays(christmas, -1).getTime()) return 'weihnachten';
  if (t >= advent1.getTime()) return 'advent';
  const epiphany = new Date(y, 0, 6);
  const baptism = addDays(epiphany, 7 - epiphany.getDay()); // Sonntag nach dem 6. Januar
  if (t <= baptism.getTime()) return 'weihnachten';
  const e = easter(y);
  if (t < addDays(e, -46).getTime()) return 'jahreskreis';
  if (t < e.getTime()) return 'fastenzeit';
  const pentecost = addDays(e, 49);
  if (t < pentecost.getTime()) return 'ostern';
  if (t === pentecost.getTime()) return 'pfingsten';
  return 'jahreskreis';
}

export type ThemeMode = 'auto' | 'light' | 'dark';
export const THEME_LABELS: Record<ThemeMode, string> = { auto: 'Automatisch', light: 'Hell', dark: 'Dunkel' };

const THEME_KEY = 'messdiener-theme';
const root = document.documentElement;
const mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

export let LITURGY = { key: 'jahreskreis', label: 'Jahreskreis' };
const listeners = new Set<() => void>();

export function getThemeMode(): ThemeMode {
  try {
    const m = localStorage.getItem(THEME_KEY);
    return m === 'light' || m === 'dark' ? m : 'auto';
  } catch { return 'auto'; }
}

export function applyTheme(): void {
  const mode = getThemeMode();
  const dark = mode === 'dark' || (mode === 'auto' && !!mq && mq.matches);
  root.setAttribute('data-theme', dark ? 'dark' : 'light');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#0b1020' : '#171F36');
  listeners.forEach((l) => l());
}

export function setThemeMode(mode: ThemeMode): void {
  try { localStorage.setItem(THEME_KEY, mode); } catch { /* ignorieren */ }
  applyTheme();
}
export function cycleTheme(): ThemeMode {
  const next = ({ auto: 'light', light: 'dark', dark: 'auto' } as const)[getThemeMode()];
  setThemeMode(next);
  return next;
}
/** Für useSyncExternalStore. */
export function subscribeTheme(cb: () => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

/** Einmal beim Start aufrufen (vor dem ersten Rendern). */
export function initTheme(): void {
  let param: string | null = null;
  try { param = new URLSearchParams(location.search).get('saison'); } catch { /* ignorieren */ }
  const key = FORCE_SEASON || (param && PALETTES[param] ? param : null) || seasonKey(new Date());
  const pal = PALETTES[key];
  const mix = (a: RGB, b: RGB, t: number) => [0, 1, 2].map((i) => Math.round(a[i] * t + b[i] * (1 - t))).join(' ');
  const c = pal.c, base: RGB = [23, 30, 51], white: RGB = [255, 255, 255];
  // Akzentfarben als Stylesheet (hell und dunkel), damit der dunkle Modus sie überschreiben kann
  const lightVars = Object.keys(c).map((step) => `--a${step}:${c[Number(step)].join(' ')};`).join('');
  const darkVars = `--a50:${mix(c[500], base, 0.16)};--a100:${mix(c[500], base, 0.28)};--a500:${mix(c[500], white, 0.85)};--a600:${c[600].join(' ')};--a700:${mix(c[500], white, 0.55)};`;
  const st = document.createElement('style');
  st.textContent = `:root{${lightVars}}html[data-theme="dark"]{${darkVars}}`;
  document.head.appendChild(st);
  root.setAttribute('data-season', key);
  LITURGY = { key, label: pal.label };
  if (mq && mq.addEventListener) mq.addEventListener('change', applyTheme);
  applyTheme();
}
