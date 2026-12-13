import type { Slot } from '../types';

export const weekdaysShort = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const weekdaysLong = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

export const pad2 = (n: number): string => String(n).padStart(2, '0');

export function parts(iso: string): { y: number; m: number; d: number; wd: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d, wd: new Date(y, m - 1, d).getDay() };
}

export function formatDate(iso: string): string {
  const p = parts(iso);
  return `${weekdaysShort[p.wd]}, ${pad2(p.d)}.${pad2(p.m)}.${p.y}`;
}

export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function timeText(zeit?: string | null): string { return zeit ? zeit.slice(0, 5) + ' Uhr' : ''; }

/** "Mo, 05.12. · 10:00 Uhr" */
export function whenText(g: { datum: string; zeit?: string | null }): string {
  const p = parts(g.datum);
  return `${weekdaysShort[p.wd]}, ${pad2(p.d)}.${pad2(p.m)}.${g.zeit ? ' · ' + timeText(g.zeit) : ''}`;
}

/** Titel ohne Klammerzusatz am Ende */
export const plain = (t?: string | null): string => (t || '').replace(/\s*\(.*\)$/, '');
export const slotText = (g: Slot): string => `${whenText(g)} · ${plain(g.titel)}`;
export const dafuerText = (v: { dafuer_datum: string; dafuer_zeit?: string | null; dafuer_titel?: string | null }): string =>
  whenText({ datum: v.dafuer_datum, zeit: v.dafuer_zeit }) + ' · ' + plain(v.dafuer_titel);
