import type { Gottesdienst, Messdiener } from '../types';
import type { ServiceStatus } from '../logic/service';
import { assignmentOf, isEveryoneAssigned, openKindOf, OPEN_LABEL } from '../logic/service';
import type { PlanData } from '../logic/service';

export function StatusBadge({ status }: { status: ServiceStatus }) {
  if (status === 'ok') return <span className="badge badge-ok">Eingeteilt</span>;
  if (status === 'unterbesetzt') return <span className="badge badge-warn">Unterbesetzt</span>;
  if (status === 'offen') return <span className="badge badge-bad">Nicht eingeteilt</span>;
  return null;
}

export function RoleDot({ type }: { type: Messdiener['type'] }) {
  return <span className={`dot ${type === 'Senior' ? 'dot-senior' : 'dot-junior'}`} />;
}

/** Eingeteilte Personen als Chips; Leiter und Kinder unterscheiden sich durch den Punkt. */
export function TeamChips({ data, g }: { data: PlanData; g: Gottesdienst }) {
  const a = assignmentOf(data, g);
  const kind = openKindOf(a);
  if (kind) return <span className="chip">{OPEN_LABEL[kind]}</span>;
  const people: Array<['senior' | 'junior', Messdiener]> = [
    ...(a.seniors || []).map((p) => ['senior', p] as ['senior', Messdiener]),
    ...(a.juniors || []).map((p) => ['junior', p] as ['junior', Messdiener]),
  ];
  if (people.length === 0) return <span className="text-sm text-slate-400">Noch niemand eingeteilt</span>;
  if (isEveryoneAssigned(data, g)) return <span className="chip">Alle Minis</span>;
  return <>{people.map(([role, p], i) => <span key={i} className="chip"><span className={`dot dot-${role}`} />{p.name}</span>)}</>;
}
