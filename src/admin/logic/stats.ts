// Statistik: Anwesenheit (Zuverlässigkeit) und Einsätze pro Mini (Dashboard).
import type { AttendanceRecord, AttendanceStatRow, ConfirmedAssignment, Gottesdienst, Messdiener, StatistikKorrektur } from '../types';
import { addDaysIso } from './dates';

export type AttendanceMap = Record<string, Record<string, AttendanceRecord>>;

export function attendanceOf(attendance: AttendanceMap, gid: string | number): Record<string, AttendanceRecord> {
  return attendance[String(gid)] || {};
}

function peopleOf(a: Pick<ConfirmedAssignment, 'seniors' | 'juniors'> | undefined): string[] {
  return a ? [...(a.seniors || []), ...(a.juniors || [])].map((p) => String(p.id)) : [];
}

/** Zuverlässigkeits-Tabelle: letzte 90 Tage, nur bestätigte Einteilungen zählen als geplant. */
export function computeAttendanceStats(
  messdiener: Messdiener[],
  gottesdienste: Gottesdienst[],
  confirmed: Record<string, ConfirmedAssignment>,
  attendance: AttendanceMap,
  today: string,
  korrekturen: Record<string, StatistikKorrektur> = {},
): { rows: AttendanceStatRow[]; countedServices: number } {
  const limitIso = addDaysIso(today, -90);
  const withAttendance = new Set<string>();
  gottesdienste.forEach((g) => {
    const id = String(g.id);
    if (g.date <= today && g.date >= limitIso && Object.keys(attendanceOf(attendance, id)).length > 0) withAttendance.add(id);
  });
  Object.entries(confirmed).forEach(([id, snapshot]) => {
    const hasAttendance = Object.keys(attendanceOf(attendance, id)).length > 0;
    if (hasAttendance && snapshot.service_date <= today && snapshot.service_date >= limitIso) withAttendance.add(id);
  });
  const counted = [...withAttendance];
  const rows = messdiener.map((m) => {
    const id = String(m.id);
    let planned = 0, came = 0, extra = 0;
    counted.forEach((gid) => {
      const was = !!attendanceOf(attendance, gid)[id];
      const assigned = peopleOf(confirmed[gid]).includes(id);
      if (assigned) { planned++; if (was) came++; } else if (was) extra++;
    });
    const k = korrekturen[id];
    planned = Math.max(0, planned + (k?.geplant_korrektur || 0));
    came = Math.max(0, came + (k?.da_korrektur || 0));
    return { m, planned, came, extra };
  }).filter((r) => r.planned || r.extra)
    .sort((a, b) => (a.planned ? a.came / a.planned : 2) - (b.planned ? b.came / b.planned : 2) || a.m.name.localeCompare(b.m.name));
  return { rows, countedServices: counted.length };
}

/** Zusammenfassung der letzten Gottesdienste (Anwesenheits-Tab). */
export function recentAttendanceSummary(
  g: Gottesdienst,
  confirmed: Record<string, ConfirmedAssignment>,
  attendance: AttendanceMap,
): string {
  const att = attendanceOf(attendance, g.id);
  const assigned = new Set(peopleOf(confirmed[String(g.id)]));
  const came = Object.keys(att).length;
  const cameAssigned = [...assigned].filter((id) => att[id]).length;
  return came === 0 ? 'Noch keine Anwesenheit erfasst' : `${came} da${assigned.size ? `, davon ${cameAssigned} von ${assigned.size} Eingeteilten` : ''}`;
}

/** Einsätze pro Mini über alle bestätigten Einteilungen, absteigend sortiert. */
export function confirmedRanking(
  messdiener: Messdiener[],
  _upcoming: Gottesdienst[],
  confirmed: Record<string, ConfirmedAssignment>,
  korrekturen: Record<string, StatistikKorrektur> = {},
): Array<{ m: Messdiener; n: number }> {
  const counts: Record<string, number> = {};
  messdiener.forEach((m) => { counts[String(m.id)] = 0; });
  Object.values(confirmed).forEach((a) => {
    new Set([...(a.seniors || []), ...(a.juniors || [])].map((p) => String(p.id))).forEach((id) => {
      if (id in counts) counts[id]++;
    });
  });
  return messdiener
    .map((m) => {
      const id = String(m.id);
      const k = korrekturen[id];
      return { m, n: Math.max(0, counts[id] + (k?.einsatz_korrektur || 0)) };
    })
    .sort((x, y) => y.n - x.n || x.m.name.localeCompare(y.m.name, 'de'));
}
