import { pressable } from '../../lib/pressable';
import { useApp } from '../store';
import { Icon, Leaf } from '../components/Icon';
import { copyAttendanceUrl, attendanceUrl, resetAttendanceKey } from '../actions';
import { openGottesdienstEdit, openStatistikModal } from '../data';
import { usePdf } from '../usePdf';
import { qrSvg } from '../../lib/qr';
import { formatTimeShort, todayString } from '../logic/dates';
import { computeAttendanceStats, recentAttendanceSummary } from '../logic/stats';
import { isSpecialService } from '../logic/templates';
import { toast } from '../../lib/toast';

export function Anwesenheit() {
  const s = useApp();
  const pdf = usePdf();
  const admin = s.role === 'admin';
  const url = attendanceUrl();
  const today = todayString();
  const { rows, countedServices } = computeAttendanceStats(s.messdiener, s.gottesdienste, s.confirmedAssignments, s.attendance, today, s.statistikKorrekturen);
  const recent = s.gottesdienste.filter((g) => g.date <= today).slice(-12).reverse();

  const sub = s.confirmationStatsError
    ? 'Bestätigungsstatistik nicht verfügbar. Bitte supabase/einteilung_statistik.sql im Supabase SQL-Editor ausführen.'
    : countedServices
      ? `Letzte 90 Tage, ${countedServices} Gottesdienst${countedServices === 1 ? '' : 'e'} mit erfasster Anwesenheit. Nur bestätigte Einteilungen zählen als geplant.`
      : 'Sobald Anwesenheit erfasst wurde, erscheint hier die Übersicht. Nur bestätigte Einteilungen zählen als geplant.';

  const onPrint = async () => {
    if (!url) { toast('Der QR-Code ist noch nicht eingerichtet. Bitte supabase/anwesenheit.sql ausführen.'); return; }
    try {
      await pdf!.saveFile(pdf!.buildAttendancePdf(url), `Anwesenheit QR-Code ${today.split('-').reverse().join('.')}.pdf`);
    } catch (e) { toast('PDF konnte nicht erstellt werden: ' + (e as Error).message); }
  };

  return (
    <section className="space-y-6">
      <div className="page-head">
        <div>
          <h2 className="page-title">Anwesenheit</h2>
          <p className="page-sub">Wer wirklich da war. Minis checken in der Sakristei per QR-Code ein. Leiter tragen im Nachhinein beim jeweiligen Gottesdienst nach.</p>
        </div>
      </div>
      <div className="panel panel-pad flex flex-col sm:flex-row gap-5 sm:items-center">
        {url
          ? <div className="qr-plate shrink-0 w-40 h-40 border border-slate-200 rounded-xl p-2 flex items-center justify-center text-xs text-slate-400 text-center" dangerouslySetInnerHTML={{ __html: qrSvg(url) }} />
          : <div className="qr-plate shrink-0 w-40 h-40 border border-slate-200 rounded-xl p-2 flex items-center justify-center text-xs text-slate-400 text-center">QR-Code noch nicht eingerichtet (anwesenheit.sql ausführen)</div>}
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="panel-title">QR-Code für die Sakristei</p>
            <p className="hint mt-1">Als PDF speichern, ausdrucken und aufhängen. Wer ihn scannt, meldet sich mit seiner PIN zum Dienst an. Einchecken geht ab 90 Minuten vor Beginn.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void onPrint()} disabled={!pdf} className="btn btn-primary btn-sm"><Icon name="export" />QR-Code als PDF</button>
            <button onClick={copyAttendanceUrl} className="btn btn-secondary btn-sm"><Icon name="copy" />Link kopieren</button>
            {admin && <button onClick={resetAttendanceKey} className="btn btn-quiet btn-sm">Neuen Code erzeugen</button>}
          </div>
        </div>
      </div>
      <div className="panel overflow-hidden">
        <div className="px-5 pt-5 pb-3">
          <div className="flex items-start justify-between gap-3">
            <p className="panel-title">Zuverlässigkeit</p>
            {admin && <button type="button" className="btn btn-secondary btn-sm" onClick={() => openStatistikModal('zuverlaessigkeit')}>Bearbeiten</button>}
          </div>
          <p className="hint mt-1">{sub}</p>
        </div>
        <table className="table-clean responsive-table">
          <thead><tr><th>Name</th><th>Eingeteilt</th><th>Da</th><th>Quote</th><th>Zusätzlich da</th></tr></thead>
          <tbody>
            {s.confirmationStatsError ? (
              <tr><td colSpan={5} className="text-slate-500" style={{ padding: '1.5rem 1rem' }}>Bestätigungsstatistik nicht verfügbar. Bitte die SQL-Migration ausführen.</td></tr>
            ) : rows.length === 0 ? (
              <tr style={{ cursor: 'default' }}><td className="text-slate-500" style={{ padding: '1.5rem 1rem' }}>Noch keine Daten.</td></tr>
            ) : rows.map((r) => {
              const quote = r.planned ? Math.round(100 * r.came / r.planned) : null;
              return (
                <tr key={r.m.id} style={{ cursor: 'default' }}>
                  <td data-label="Name" className="font-semibold text-slate-900">{r.m.name}</td>
                  <td data-label="Eingeteilt">{r.planned}</td>
                  <td data-label="Da">{r.came}</td>
                  <td data-label="Quote">{quote === null ? <span className="text-slate-400">–</span> : <span className={quote < 70 ? 'text-bad font-semibold' : ''}>{quote} %</span>}</td>
                  <td data-label="Zusätzlich da">{r.extra || <span className="text-slate-400">–</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="panel overflow-hidden">
        <div className="px-5 pt-5 pb-3">
          <p className="panel-title">Letzte Gottesdienste</p>
          <p className="hint mt-1">Klicke auf einen Gottesdienst, um Anwesenheit nachzutragen.</p>
        </div>
        <div>
          {recent.length === 0 ? <p className="px-5 py-6 text-sm text-slate-500">Noch keine vergangenen Gottesdienste.</p> : recent.map((g) => (
            <div key={g.id} className="row" role="button" {...pressable(() => openGottesdienstEdit(g.id))} title="Zum Nachtragen klicken">
              <Leaf date={g.date} special={isSpecialService(s.templates, g)} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">{g.title} <span className="font-normal text-slate-500">{formatTimeShort(g.time)}</span></p>
                <p className="text-sm text-slate-500">{recentAttendanceSummary(g, s.confirmedAssignments, s.attendance)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
