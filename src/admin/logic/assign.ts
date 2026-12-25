// Automatische Einteilung: Fairness-Zählung, Partnergruppen und Auswahl (reine Funktionen).
import type { Abwesenheit, Assignment, ConfirmedAssignment, Gottesdienst, Messdiener, StatistikKorrektur, Templates } from '../types';
import { isAvailableOn, partnerIds } from './availability';
import { getAutoTemplateForDate } from './templates';
import { openKindOf } from './service';

/**
 * Wählt Minis nach Fairness (wenigste Einsätze zuerst). Leiter und Kinder liegen im selben Topf:
 * Zuerst wird nur die Mindestanzahl Leiter (minSeniors) erfüllt, danach werden die übrigen Plätze
 * (totalSlots = alle noch freien Plätze) ohne Rücksicht auf Leiter oder Kind nach Fairness gefüllt.
 * Partner, die am Tag beide verfügbar sind, bilden eine Gruppe und werden nur gemeinsam eingeteilt,
 * und nur, wenn die ganze Gruppe noch in die freien Plätze passt.
 */
export function pickWithPartners(
  available: Messdiener[],
  minSeniors: number,
  totalSlots: number,
  counts: Record<string, number>,
  last: Record<string, string> = {},
): { seniors: Messdiener[]; juniors: Messdiener[] } {
  const byId = new Map(available.map((m) => [String(m.id), m]));
  const seen = new Set<string>();
  const groups: Messdiener[][] = [];
  for (const m of available) {
    if (seen.has(String(m.id))) continue;
    const group: Messdiener[] = [];
    const stack: Messdiener[] = [m];
    seen.add(String(m.id));
    while (stack.length) {
      const cur = stack.pop()!;
      group.push(cur);
      for (const pid of partnerIds(cur)) {
        if (byId.has(pid) && !seen.has(pid)) { seen.add(pid); stack.push(byId.get(pid)!); }
      }
    }
    groups.push(group);
  }
  const score = (g: Messdiener[]) => g.reduce((sum, m) => sum + (counts[m.id] || 0), 0) / g.length;
  // Zuerst wer am wenigsten dran war; bei Gleichstand wer am längsten nicht dran war
  const lastOf = (g: Messdiener[]) => g.reduce<string | null>((min, m) => { const l = last[m.id] || ''; return min === null || l < min ? l : min; }, null) || '';
  groups.sort((a, b) => (score(a) - score(b)) || lastOf(a).localeCompare(lastOf(b)));

  const picked: Messdiener[] = [];
  const taken = new Set<Messdiener[]>();
  const leiterCount = () => picked.filter((m) => m.type === 'Senior').length;
  // 1) Mindestanzahl Leiter: nur Gruppen mit mindestens einem Leiter, fairste zuerst
  for (const g of groups) {
    if (leiterCount() >= minSeniors) break;
    if (!g.some((m) => m.type === 'Senior')) continue;
    if (picked.length + g.length > totalSlots) continue;
    picked.push(...g);
    taken.add(g);
  }
  // 2) Restliche Plätze: alle, Leiter wie Kinder, nach Fairness. Bei völligem Gleichstand kommen
  //    Kinder zuerst dran, damit die Leiter für die Mindestanzahl der nächsten Gottesdienste frei bleiben.
  const hasLeiter = (g: Messdiener[]) => (g.some((m) => m.type === 'Senior') ? 1 : 0);
  const rest = [...groups].sort((a, b) =>
    (score(a) - score(b)) || lastOf(a).localeCompare(lastOf(b)) || (hasLeiter(a) - hasLeiter(b)));
  for (const g of rest) {
    if (taken.has(g)) continue;
    if (picked.length + g.length > totalSlots) continue;
    picked.push(...g);
  }
  // Gespeichert wird weiter getrennt nach Typ (Leiter in "seniors", Kinder in "juniors")
  return {
    seniors: picked.filter((m) => m.type === 'Senior'),
    juniors: picked.filter((m) => m.type === 'Junior'),
  };
}

export interface AutoAssignInput {
  messdiener: Messdiener[];
  absences: Abwesenheit[];
  assignments: Record<string, Assignment>;
  confirmedAssignments: Record<string, ConfirmedAssignment>;
  statistikKorrekturen: Record<string, StatistikKorrektur>;
  templates: Templates;
  /** Gottesdienste im Zeitraum, nach Datum sortiert (nicht leer). */
  targets: Gottesdienst[];
  allMinis: boolean;
}

/** Fairness-Zähler vorbereiten: bestätigte Einsätze der letzten/nächsten 16 Wochen und bereits gesetzte Minis. */
export function buildCounts(input: Pick<AutoAssignInput, 'messdiener' | 'assignments' | 'confirmedAssignments' | 'statistikKorrekturen' | 'targets'>) {
  const { messdiener, assignments, confirmedAssignments, statistikKorrekturen, targets } = input;
  const counts: Record<string, number> = {};
  const last: Record<string, string> = {}; // Datum des letzten Einsatzes je Mini
  messdiener.forEach((m) => {
    const id = String(m.id);
    counts[id] = Math.max(0, statistikKorrekturen[id]?.einsatz_korrektur || 0);
  });

  // Alle bestätigten Einsätze des Verlaufs zählen mit. Das engere bisherige
  // 16-Wochen-Fenster führte dazu, dass Einteilungen aus früheren Zeiträumen
  // plötzlich verschwanden und die Verteilung wiederholt unfair wurde.
  const targetIds = new Set(targets.map((g) => String(g.id)));
  Object.values(confirmedAssignments).forEach((a) => {
    const serviceId = String(a.gottesdienst_id);
    if (targetIds.has(serviceId)) return;
    new Set([...(a.seniors || []), ...(a.juniors || [])].map((p) => String(p.id))).forEach((id) => {
      if (counts[id] === undefined) return;
      counts[id]++;
      if (!last[id] || a.service_date > last[id]) last[id] = a.service_date;
    });
  });

  // Bereits eingeteilte Minis im Zielzeitraum bleiben gesetzt und zählen vorab
  // mit, damit manuelle Einteilungen die Verteilung der freien Plätze beeinflussen.
  const existingByService = new Map<string, Assignment>();
  targets.forEach((g) => {
    const current = assignments[g.id] || confirmedAssignments[String(g.id)] || { seniors: [], juniors: [] };
    const seniors = current.seniors || [];
    const juniors = current.juniors || [];
    existingByService.set(String(g.id), { seniors, juniors });
    const uniqueIds = new Set([...seniors, ...juniors].map((m) => String(m.id)));
    uniqueIds.forEach((id) => {
      if (counts[id] === undefined) return;
      counts[id]++;
      if (!last[id] || g.date > last[id]) last[id] = g.date;
    });
  });
  return { counts, last, existingByService };
}

/** Berechnet die neue Einteilung für alle Gottesdienste im Zeitraum (gleiche Reihenfolge wie targets). */
export function computeAutoAssignment(input: AutoAssignInput): Array<{ gottesdienst: Gottesdienst; assignment: Assignment }> {
  const { messdiener, absences, templates, targets, allMinis } = input;
  const { counts, last, existingByService } = buildCounts(input);
  const result: Array<{ gottesdienst: Gottesdienst; assignment: Assignment }> = [];

  for (const g of targets) {
    const existing = existingByService.get(String(g.id)) || { seniors: [], juniors: [] };
    // "Freiwillige vor" / "Alle" bleiben, wie sie sind
    if (openKindOf(existing)) { result.push({ gottesdienst: g, assignment: existing }); continue; }
    const alreadyAssigned = new Set([...existing.seniors, ...existing.juniors].map((m) => String(m.id)));
    const blockedFromAuto = new Set(alreadyAssigned);
    [...existing.seniors, ...existing.juniors].forEach((m) => partnerIds(m).forEach((id) => blockedFromAuto.add(id)));
    const available = messdiener.filter((m) => isAvailableOn(absences, m, g.date));

    const byFair = (a: Messdiener, b: Messdiener) => (counts[a.id] - counts[b.id]) || String(last[a.id] || '').localeCompare(String(last[b.id] || ''));
    const seniors = available.filter((m) => m.type === 'Senior' && !alreadyAssigned.has(String(m.id))).sort(byFair);
    const juniors = available.filter((m) => m.type === 'Junior' && !alreadyAssigned.has(String(m.id))).sort(byFair);

    // Sonntags-/Freitags-Vorlage gilt standardmäßig für alle Gottesdienste an diesem Wochentag
    const tpl = getAutoTemplateForDate(templates, g.date);
    const needSeniors = tpl ? tpl.seniors : g.seniors;
    const needJuniors = tpl ? tpl.juniors : g.juniors;
    const useAll = allMinis || (tpl && tpl.allMinis);

    let chosenSeniors: Messdiener[], chosenJuniors: Messdiener[];
    if (useAll) {
      chosenSeniors = [...existing.seniors, ...seniors];
      chosenJuniors = [...existing.juniors, ...juniors];
    } else {
      const remaining = available.filter((m) => !blockedFromAuto.has(String(m.id)));
      // Mindestzahl Leiter muss erfüllt sein; die übrigen Plätze füllen Leiter und Kinder gemeinsam
      const picked = pickWithPartners(
        remaining,
        Math.max(0, needSeniors - existing.seniors.length),
        Math.max(0, needSeniors + needJuniors - existing.seniors.length - existing.juniors.length),
        counts,
        last,
      );
      chosenSeniors = [...existing.seniors, ...picked.seniors];
      chosenJuniors = [...existing.juniors, ...picked.juniors];
    }
    const selectedIds = new Set([...chosenSeniors, ...chosenJuniors].map((m) => String(m.id)));
    [...seniors, ...juniors]
      .filter((m) => selectedIds.has(String(m.id)) && !alreadyAssigned.has(String(m.id)))
      .forEach((m) => {
        counts[m.id]++;
        if (!last[m.id] || g.date > last[m.id]) last[m.id] = g.date;
      });

    result.push({ gottesdienst: g, assignment: { seniors: chosenSeniors, juniors: chosenJuniors } });
  }
  return result;
}

/** Häufigkeit je Person im Einteilungszeitraum; die bearbeitete Messe zählt mit ihrer aktuellen Auswahl. */
export function editFrequencyCounts(
  periodServices: Gottesdienst[],
  assignments: Record<string, Assignment>,
  currentId: string | null,
  selectedIds: string[],
): Map<string, number> {
  const counts = new Map<string, number>();
  periodServices.forEach((g) => {
    const people = String(g.id) === currentId
      ? selectedIds
      : [...(assignments[g.id]?.seniors || []), ...(assignments[g.id]?.juniors || [])].map((m) => String(m.id));
    new Set(people.map(String)).forEach((id) => counts.set(id, (counts.get(id) || 0) + 1));
  });
  return counts;
}
