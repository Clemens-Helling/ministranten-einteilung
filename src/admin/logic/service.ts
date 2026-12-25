// Status und Beschriftung von Gottesdiensten (reine Funktionen auf Daten, kein DOM).
import type { Abwesenheit, Assignment, Gottesdienst, Messdiener, Templates } from '../types';
import { dayNames, dowOf } from './dates';
import { isAvailableOn } from './availability';
import { isSpecialService } from './templates';

export interface PlanData {
  messdiener: Messdiener[];
  assignments: Record<string, Assignment>;
  absences: Abwesenheit[];
}

export type ServiceStatus = 'ok' | 'unterbesetzt' | 'offen';

const EMPTY: Assignment = { seniors: [], juniors: [] };

/** Statt einzelner Namen: der Plan zeigt nur diesen Text. Gespeichert als Platzhalter in "juniors". */
export type OpenKind = 'freiwillige' | 'alle';
export const OPEN_LABEL: Record<OpenKind, string> = { freiwillige: 'Freiwillige vor', alle: 'Alle' };
const OPEN_ID: Record<OpenKind, string> = { freiwillige: '__freiwillige', alle: '__alle' };
const OPEN_KINDS: OpenKind[] = ['freiwillige', 'alle'];

export function openAssignment(kind: OpenKind): Assignment {
  return { seniors: [], juniors: [{ id: OPEN_ID[kind], name: OPEN_LABEL[kind], type: 'Junior', days: [] }] };
}

export function openKindOf(a: Assignment | undefined): OpenKind | null {
  const ids = [...(a?.seniors || []), ...(a?.juniors || [])].map((p) => String(p.id));
  return OPEN_KINDS.find((k) => ids.includes(OPEN_ID[k])) ?? null;
}

export function assignmentOf(d: Pick<PlanData, 'assignments'>, g: Pick<Gottesdienst, 'id'>): Assignment {
  return d.assignments[g.id] || EMPTY;
}

export function assignedPeople(d: Pick<PlanData, 'assignments'>, g: Pick<Gottesdienst, 'id'>): Messdiener[] {
  const a = assignmentOf(d, g);
  return [...(a.seniors || []), ...(a.juniors || [])];
}

/** true, wenn jeder an diesem Wochentag verfügbare Mini eingeteilt ist */
export function isEveryoneAssigned(d: PlanData, g: Gottesdienst): boolean {
  const people = assignedPeople(d, g);
  if (people.length === 0) return false;
  const available = d.messdiener.filter((m) => isAvailableOn(d.absences, m, g.date));
  const assignedIds = new Set(people.map((p) => String(p.id)));
  return available.length > 0 && available.every((m) => assignedIds.has(String(m.id)));
}

/** 'offen' = niemand eingeteilt, 'unterbesetzt' = zu wenige, 'ok' = vollständig */
export function serviceStatus(d: PlanData, g: Gottesdienst): ServiceStatus {
  const a = assignmentOf(d, g);
  if (openKindOf(a)) return 'ok';
  const total = (a.seniors || []).length + (a.juniors || []).length;
  if (total === 0) return 'offen';
  if (isEveryoneAssigned(d, g)) return 'ok';
  // Mindestens g.seniors Leiter, insgesamt g.seniors + g.juniors Personen (Leiter dürfen auch Kinderplätze füllen)
  if ((a.seniors || []).length < g.seniors || total < g.seniors + g.juniors) return 'unterbesetzt';
  return 'ok';
}

export function serviceLabel(templates: Templates, g: Gottesdienst): string {
  return isSpecialService(templates, g) ? g.title.trim() : dayNames[dowOf(g.date)];
}

/** Leiter und Kinder in einem Feld; "alle", wenn jeder verfügbare Mini eingeteilt ist */
export function groupText(d: PlanData, g: Gottesdienst): string {
  const kind = openKindOf(assignmentOf(d, g));
  if (kind) return OPEN_LABEL[kind];
  const people = assignedPeople(d, g);
  if (people.length === 0) return '';
  if (isEveryoneAssigned(d, g)) return 'alle';
  return people.map((p) => p.name).join(', ');
}
