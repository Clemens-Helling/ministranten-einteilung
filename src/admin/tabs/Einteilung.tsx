import { pressable } from '../../lib/pressable';
import { useApp, setState } from '../store';
import { Icon, Leaf } from '../components/Icon';
import { StatusBadge, TeamChips } from '../components/Badges';
import { confirmOne, confirmSchedule, periodServices, runAutoAssign, toggleOpenService } from '../actions';
import { openGottesdienstEdit } from '../data';
import { formatTimeShort } from '../logic/dates';
import { openKindOf, serviceLabel, serviceStatus } from '../logic/service';
import { OpenButtons } from '../components/OpenButtons';
import { isSpecialService } from '../logic/templates';

export function Einteilung() {
  const s = useApp();
  const items = periodServices();
  return (
    <section className="space-y-6">
      <div className="page-head">
        <div>
          <h2 className="page-title">Einteilung</h2>
          <p className="page-sub">Verteilt die Minis fair auf alle Gottesdienste im Zeitraum und speichert einen Entwurf. Bereits eingeteilte Minis bleiben eingeteilt und werden bei der Verteilung der übrigen Plätze mitgezählt. Bestätigte Einsätze der letzten und nächsten 16 Wochen zählen ebenfalls mit.</p>
        </div>
      </div>
      <div className="panel panel-pad space-y-5">
        {s.confirmationStatsError && (
          <p role="alert" className="text-sm rounded-lg p-3 border msg-bad">
            Bestätigungsstatistik nicht verfügbar. Bitte supabase/einteilung_statistik.sql im Supabase SQL-Editor ausführen. ({s.confirmationStatsError})
          </p>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="schedule-start" className="label">Einteilung ab</label>
            <input type="date" id="schedule-start" className="field" value={s.scheduleStart} onChange={(e) => setState({ scheduleStart: e.target.value })} />
          </div>
          <div>
            <label htmlFor="schedule-end" className="label">Einteilung bis</label>
            <input type="date" id="schedule-end" className="field" value={s.scheduleEnd} onChange={(e) => setState({ scheduleEnd: e.target.value })} />
          </div>
        </div>
        <label className="flex items-start gap-3 cursor-pointer">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={s.assignAll} onChange={(e) => setState({ assignAll: e.target.checked })} />
          <span>
            <span className="block text-sm font-semibold text-slate-900">Alle Minis einsetzen</span>
            <span className="block hint mt-0.5">Teilt für jeden Gottesdienst im Zeitraum alle Leiter und Kinder ein, die an dem Wochentag verfügbar sind. Die eingestellte Anzahl wird ignoriert.</span>
          </span>
        </label>
        <div className="pt-1">
          <div className="flex flex-wrap gap-2">
            <button onClick={runAutoAssign} className="btn btn-primary"><Icon name="checklist" />Einteilen und speichern</button>
            <button onClick={() => void confirmSchedule()} className="btn btn-secondary">Einteilung bestätigen</button>
          </div>
          <p className="hint mt-2">Leiter werden wie Kinder eingeteilt, nur die Mindestanzahl Leiter pro Gottesdienst ist garantiert; alle übrigen Plätze verteilt die Einteilung nach Häufigkeit.</p>
          <p className="hint mt-2">Entwürfe zählen noch nicht zur Statistik. „Einteilung bestätigen“ gilt für alle Gottesdienste im gewählten Zeitraum, einzelne Messen bestätigst du direkt in der Liste.</p>
        </div>
      </div>
      <div>
        {items.length === 0 ? (
          <div className="panel panel-pad text-sm text-slate-500">Im gewählten Zeitraum gibt es keine Gottesdienste. Stelle oben „ab" und „bis" ein oder lege Gottesdienste an.</div>
        ) : (
          <div className="panel overflow-hidden">
            {items.map((g) => {
              const confirmed = !!s.confirmedAssignments[String(g.id)];
              return (
                <div key={g.id} className="row" role="button" {...pressable(() => openGottesdienstEdit(g.id))} title="Zum Bearbeiten klicken">
                  <Leaf date={g.date} special={isSpecialService(s.templates, g)} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900 leading-snug">{serviceLabel(s.templates, g)}<span className="font-normal text-slate-500 ml-2">{formatTimeShort(g.time)}</span></p>
                    <div className="flex flex-wrap gap-1.5 mt-1.5"><TeamChips data={s} g={g} /></div>
                    <div className="flex flex-wrap gap-2 mt-2">
                      <OpenButtons active={openKindOf(s.assignments[g.id])} onToggle={(kind) => void toggleOpenService(g.id, kind)} />
                      {!confirmed && !s.confirmationStatsError && (
                        <button type="button" className="btn btn-secondary btn-sm"
                          onClick={(e) => { e.stopPropagation(); void confirmOne(g.id); }}>Diese Messe bestätigen</button>
                      )}
                    </div>
                  </div>
                  <span className={`badge ${confirmed ? 'badge-ok' : 'badge-warn'}`}>{confirmed ? 'Bestätigt' : 'Entwurf'}</span>
                  <span className="hidden sm:inline-flex"><StatusBadge status={serviceStatus(s, g)} /></span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
