// Datums- und Zeit-Helfer (reine Funktionen, Datumsstrings im Format YYYY-MM-DD).
import type { Gottesdienst } from '../types';

export const monthShort = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
export const weekdayShort = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
export const dayNames = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
export const monthNames = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** Date -> "YYYY-MM-DD" in lokaler Zeit. */
export function isoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function todayString(): string {
  return isoDate(new Date());
}

/** Wochentag (0 = Sonntag) eines Datumsstrings. */
export function dowOf(dateStr: string): number {
  return new Date(`${dateStr}T12:00:00`).getDay();
}

/** Datumsstring um n Tage verschieben. */
export function addDaysIso(dateStr: string, n: number): string {
  const d = new Date(`${dateStr}T12:00:00`);
  d.setDate(d.getDate() + n);
  return isoDate(d);
}

export function relativeDay(dateStr: string): string {
  const n = Math.round((new Date(`${dateStr}T12:00:00`).getTime() - new Date(`${todayString()}T12:00:00`).getTime()) / 86400000);
  return n === 0 ? 'heute' : n === 1 ? 'morgen' : `in ${n} Tagen`;
}

export function longDate(dateStr: string): string {
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** "2026-03-08" -> "08.03.26" */
export function formatDateShort(dateStr: string): string {
  const [y, m, d] = dateStr.split('-');
  return `${d}.${m}.${y.slice(2)}`;
}

/** "09:30" -> "9:30 Uhr", "19:00" -> "19 Uhr" */
export function formatTimeShort(timeStr: string | null | undefined): string {
  const [h, m] = (timeStr || '').split(':');
  if (h === undefined || h === '') return '';
  const hour = String(parseInt(h, 10));
  return m && parseInt(m, 10) !== 0 ? `${hour}:${m} Uhr` : `${hour} Uhr`;
}

/** ISO-Zeitstempel -> "TT.MM.JJJJ" (leer bei fehlendem Wert). */
export function shortDate(iso: string | null | undefined): string {
  return iso ? new Date(iso).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
}

/** Nächstes Datum (heute eingeschlossen) mit dem gegebenen Wochentag. */
export function nextWeekdayDate(weekday: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + ((weekday - d.getDay() + 7) % 7));
  return isoDate(d);
}

/** Sortierung nach Datum und Uhrzeit. */
export function sortGottesdiensteByDate<T extends Pick<Gottesdienst, 'date' | 'time'>>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const dateCmp = String(a.date || '').localeCompare(String(b.date || ''));
    if (dateCmp !== 0) return dateCmp;
    return String(a.time || '').localeCompare(String(b.time || ''));
  });
}

/** Gottesdienste im Zeitraum (nur wenn beide Grenzen gesetzt sind), sortiert. */
export function inPeriod(items: Gottesdienst[], start: string, end: string): Gottesdienst[] {
  let list = items;
  if (start && end) list = list.filter((g) => g.date >= start && g.date <= end);
  return sortGottesdiensteByDate(list);
}

export function normalizeSearch(str: unknown): string {
  return String(str || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
