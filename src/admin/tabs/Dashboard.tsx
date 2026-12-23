import { pressable } from '../../lib/pressable';
import { useApp } from '../store';
import { Icon, Leaf } from '../components/Icon';
import { StatusBadge, TeamChips } from '../components/Badges';
import { openAbsenceModal } from '../actions';
import { openGottesdienstEdit, openGottesdienstModal, openStatistikModal, switchTab, triggerJob } from '../data';
import { absenceCandidates, absenceRange } from '../logic/availability';
import { formatDateShort, formatTimeShort, longDate, relativeDay, sortGottesdiensteByDate, todayString } from '../logic/dates';
import { groupText, serviceLabel, serviceStatus, type ServiceStatus } from '../logic/service';
import { isSpecialService } from '../logic/templates';
import { confirmedRanking } from '../logic/stats';
import type { Gottesdienst } from '../types';

export function Dashboard() {
  const s = useApp();
  const admin = s.role === 'admin';
  const today = todayString();
  const upcoming = sortGottesdiensteByDate(s.gottesdienste.filter((g) => g.date >= today));
  const seniorsCount = s.messdiener.filter((m) => m.type === 'Senior').length;
  const juniorsCount = s.messdiener.length - seniorsCount;
  const statuses = upcoming.map((g) => ({ g, status: serviceStatus(s, g) }));
  const okCount = statuses.filter((x) => x.status === 'ok').length;
  const problems = statuses.filter((x) => x.status !== 'ok');
  const openCount = problems.filter((x) => x.status === 'offen').length;
  const underCount = problems.length - openCount;
  const next = statuses[0];
  const later = statuses.slice(1, 7);

  const ranking = confirmedRanking(s.messdiener, upcoming, s.confirmedAssignments, s.statistikKorrekturen);
  const maxN = Math.max(1, ...ranking.map((r) => r.n));

  // Abwesenheiten (kommende), nur Personen, die es noch gibt
  const absUpcoming = (s.absences || [])
    .filter((a) => a.bis >= today)
    .map((a) => ({ a, m: s.messdiener.find((x) => String(x.id) === String(a.messdiener_id)) }))
    .filter((x) => !!x.m)
    .sort((x, y) => x.a.von.localeCompare(y.a.von));
  const editable = new Set(absenceCandidates(s.messdiener, admin).map((c) => String(c.id)));

  const Row = ({ g, status }: { g: Gottesdienst; status: ServiceStatus }) => (
    <div className="row" role="button" {...pressable(() => openGottesdienstEdit(g.id))} title="Zum Bearbeiten klicken">
      <Leaf date={g.date} special={isSpecialService(s.templates, g)} />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-slate-900 leading-snug">{serviceLabel(s.templates, g)}<span className="font-normal text-slate-500 ml-2">{formatTimeShort(g.time)}</span></p>
        <p className="text-sm text-slate-600 mt-0.5 break-words">{groupText(s, g) ? groupText(s, g) : <span className="text-slate-400">Noch niemand eingeteilt</span>}</p>
      </div>
      <StatusBadge status={status} />
    </div>
  );

  const Stat = ({ value, label, hint, tone }: { value: string | number; label: string; hint: string; tone?: string }) => (
    <div className="stat">
      <div className={`stat-value ${tone || ''}`}>{value}</div>
      <div className="stat-label">{label}</div>
      <div className="hint mt-0.5">{hint}</div>
    </div>
  );

  return (
    <section className="space-y-6">
      <div className="page-head">
        <div>
          <h2 className="page-title">Übersicht</h2>
          <p className="page-sub">{new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={triggerJob} disabled={s.jobBusy} className="btn btn-quiet">{s.jobBusy ? 'Läuft …' : 'Gottesdienste aktualisieren'}</button>
          <button onClick={() => switchTab('einteilung')} className="btn btn-secondary"><Icon name="checklist" />Einteilen</button>
          <button onClick={() => { switchTab('gottesdienste'); openGottesdienstModal(); }} className="btn btn-primary"><Icon name="plus" />Gottesdienst anlegen</button>
        </div>
      </div>
      <div className="space-y-6">
        {next ? (
          <section className="panel next" aria-label="Nächster Gottesdienst">
            <Leaf date={next.g.date} large special={isSpecialService(s.templates, next.g)} />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-slate-500">Nächster Gottesdienst, {relativeDay(next.g.date)}</p>
              <h3 className="next-title mt-1">{serviceLabel(s.templates, next.g)}</h3>
              <p className="text-slate-600 mt-1">{longDate(next.g.date)}, {formatTimeShort(next.g.time)}</p>
              <div className="flex flex-wrap gap-1.5 mt-4"><TeamChips data={s} g={next.g} /></div>
            </div>
            <div className="flex w-full justify-between sm:w-auto sm:flex-col items-center sm:items-end gap-3">
              <StatusBadge status={next.status} />
              <button className="btn btn-secondary btn-sm" onClick={() => openGottesdienstEdit(next.g.id)}>Bearbeiten</button>
            </div>
          </section>
        ) : (
          <section className="panel next">
            <div className="min-w-0 flex-1">
              <h3 className="next-title">Noch kein Gottesdienst geplant</h3>
              <p className="text-slate-600 mt-1">Lege den nächsten Gottesdienst an, dann erscheint er hier mit seinem Team.</p>
            </div>
            <button className="btn btn-primary" onClick={() => { switchTab('gottesdienste'); openGottesdienstModal(); }}><Icon name="plus" />Gottesdienst anlegen</button>
          </section>
        )}

        <div className="stats">
          <Stat value={s.messdiener.length} label="Messdiener" hint={`${seniorsCount} Leiter, ${juniorsCount} Kinder`} />
          <Stat value={upcoming.length} label="Kommende Gottesdienste" hint={`${s.gottesdienste.length} insgesamt geplant`} />
          <Stat value={upcoming.length ? `${okCount} von ${upcoming.length}` : '–'} label="Vollständig eingeteilt" hint="unter den kommenden" tone="text-emerald-700" />
          <Stat value={problems.length} label="Handlungsbedarf" hint={problems.length ? 'ohne oder mit zu wenig Einteilung' : 'alles erledigt'} tone={problems.length ? 'text-rose-700' : 'text-emerald-700'} />
        </div>

        {problems.length > 0 && (
          <div className="panel panel-pad notice flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-slate-900">{problems.length === 1 ? '1 Gottesdienst braucht noch Einteilung' : `${problems.length} Gottesdienste brauchen noch Einteilung`}</p>
              <p className="hint mt-0.5">{[openCount ? `${openCount} ohne Team` : '', underCount ? `${underCount} unterbesetzt` : ''].filter(Boolean).join(', ')}</p>
            </div>
            <button className="btn btn-primary" onClick={() => switchTab('einteilung')}><Icon name="checklist" />Jetzt einteilen</button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <div className="lg:col-span-2 space-y-6">
            <div className="panel overflow-hidden">
              <div className="px-5 pt-4 pb-3"><h3 className="panel-title">Als Nächstes</h3></div>
              <div className="border-t border-slate-100">
                {later.length
                  ? later.map((x) => <Row key={x.g.id} g={x.g} status={x.status} />)
                  : <p className="px-5 py-4 text-sm text-slate-500">{next ? 'Danach ist noch nichts geplant.' : 'Keine kommenden Gottesdienste.'}</p>}
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <div className="panel panel-pad">
              <div className="flex items-start justify-between gap-3">
                <h3 className="panel-title">Einsätze pro Mini</h3>
                {admin && <button type="button" className="btn btn-secondary btn-sm" onClick={() => openStatistikModal('einteilung')}>Bearbeiten</button>}
              </div>
              <p className="hint mt-1">alle bestätigten Einteilungen, unabhängig vom Zeitraum</p>
              <p className="hint mt-2 mb-4 flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5"><span className="dot dot-senior" />Leiter</span>
                <span className="inline-flex items-center gap-1.5"><span className="dot dot-junior" />Kinder</span></p>
              {s.confirmationStatsError
                ? <p className="text-sm text-rose-700">Bestätigungsstatistik nicht verfügbar. SQL-Migration ausführen.</p>
                : ranking.length ? (
                  <div className="space-y-2.5">
                    {ranking.map(({ m, n }) => (
                      <div key={m.id} className="flex items-center gap-3 text-sm">
                        <span className={`w-28 truncate ${n === 0 ? 'text-amber-700 font-medium' : 'text-slate-700'}`} title={m.name}>{m.name}</span>
                        <div className="bar-track"><div className="bar-fill" style={{ width: `${(n / maxN) * 100}%`, background: m.type === 'Senior' ? 'var(--senior)' : 'var(--junior)' }} /></div>
                        <span className="w-5 text-right tabular-nums text-slate-600">{n}</span>
                      </div>
                    ))}
                  </div>
                ) : <p className="text-sm text-slate-500">Noch keine Messdiener angelegt.</p>}
            </div>
            <div className="panel panel-pad">
              <div className="flex items-center justify-between gap-3 mb-2">
                <h3 className="panel-title">Abwesenheiten</h3>
                <button onClick={() => openAbsenceModal()} className="btn btn-secondary btn-sm">Eintragen</button>
              </div>
              {absUpcoming.length === 0 ? <p className="text-sm text-slate-500">Zurzeit hat sich niemand abgemeldet.</p> : (
                <>
                  <div>
                    {absUpcoming.slice(0, 8).map(({ a, m }) => {
                      const can = editable.has(String(m!.id));
                      return (
                        <div key={String(a.id)} className={`py-2.5 text-sm flex justify-between gap-3 border-t border-slate-100 first:border-0${can ? ' cursor-pointer' : ''}`}
                          onClick={can ? () => openAbsenceModal(String(m!.id)) : undefined} title={can ? 'Zum Bearbeiten antippen' : undefined}>
                          <span className="min-w-0">
                            <span className="block font-medium text-slate-800 truncate">{m!.name}</span>
                            {a.grund ? <span className="block text-xs text-slate-500 truncate">{a.grund}</span> : null}
                          </span>
                          <span className="text-slate-500 whitespace-nowrap">{absenceRange(a, formatDateShort)}</span>
                        </div>
                      );
                    })}
                  </div>
                  {absUpcoming.length > 8 && <p className="text-xs text-slate-500 mt-2">und {absUpcoming.length - 8} weitere</p>}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
