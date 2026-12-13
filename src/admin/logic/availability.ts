// Verfügbarkeit, Abwesenheiten und Partner.
import type { Abwesenheit, Messdiener } from '../types';
import { dowOf, todayString } from './dates';

export function partnerIds(m: Pick<Messdiener, 'partners'> | null | undefined): string[] {
  return (m && Array.isArray(m.partners) ? m.partners : []).map(String);
}

export function findAbsence(absences: Abwesenheit[] | undefined, m: Pick<Messdiener, 'id'>, dateStr: string): Abwesenheit | undefined {
  const id = String(m.id);
  return (absences || []).find((a) => String(a.messdiener_id) === id && a.von <= dateStr && dateStr <= a.bis);
}

export function isAbsent(absences: Abwesenheit[] | undefined, m: Pick<Messdiener, 'id'>, dateStr: string): boolean {
  return !!findAbsence(absences, m, dateStr);
}

/** verfügbar = Wochentag passt und keine eingetragene Abwesenheit */
export function isAvailableOn(absences: Abwesenheit[] | undefined, m: Pick<Messdiener, 'id' | 'days'>, dateStr: string): boolean {
  return (m.days || []).includes(dowOf(dateStr)) && !isAbsent(absences, m, dateStr);
}

/** Wer in der App Abwesenheiten eintragen darf: Admins für alle, Leiter nur für Leiter. */
export function absenceCandidates(messdiener: Messdiener[], admin: boolean): Messdiener[] {
  return messdiener
    .filter((m) => admin || m.type === 'Senior')
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

export function upcomingAbsencesOf(absences: Abwesenheit[] | undefined, id: string): Abwesenheit[] {
  const today = todayString();
  return (absences || [])
    .filter((a) => String(a.messdiener_id) === String(id) && a.bis >= today)
    .sort((x, y) => x.von.localeCompare(y.von));
}

/** "08.03.26" bzw. "08.03.26 bis 10.03.26" */
export function absenceRange(a: Abwesenheit, fmt: (d: string) => string): string {
  return a.von === a.bis ? fmt(a.von) : `${fmt(a.von)} bis ${fmt(a.bis)}`;
}
