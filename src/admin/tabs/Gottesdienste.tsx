import { useApp } from '../store';
import { Icon, Leaf } from '../components/Icon';
import { StatusBadge } from '../components/Badges';
import { deleteGottesdienst } from '../actions';
import { openGottesdienstEdit, openGottesdienstModal } from '../data';
import { formatTimeShort, sortGottesdiensteByDate, todayString } from '../logic/dates';
import { serviceStatus } from '../logic/service';
import { isSpecialService } from '../logic/templates';

export function Gottesdienste() {
  const s = useApp();
  const todayStr = todayString();
  const sorted = sortGottesdiensteByDate(s.gottesdienste);
  return (
    <section className="space-y-6">
      <div className="page-head">
        <div>
          <h2 className="page-title">Gottesdienste</h2>
          <p className="page-sub">Alle geplanten Messen. Klicke auf eine Zeile, um sie zu bearbeiten.</p>
        </div>
        <button onClick={openGottesdienstModal} className="btn btn-primary"><Icon name="plus" />Gottesdienst hinzufügen</button>
      </div>
      <div className="panel overflow-hidden">
        <table className="table-clean responsive-table">
          <thead>
            <tr>
              <th>Datum</th><th>Anlass</th><th>Benötigt</th><th>Status</th>
              <th className="text-right"><span className="sr-only">Aktionen</span></th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((g) => {
              const past = g.date < todayStr;
              return (
                <tr key={g.id} onClick={() => openGottesdienstEdit(g.id)} title="Zum Bearbeiten klicken" className={past ? 'text-slate-500' : ''}>
                  <td data-label="Datum"><span className="inline-flex items-center gap-3"><Leaf date={g.date} special={isSpecialService(s.templates, g)} /><span className="whitespace-nowrap">{formatTimeShort(g.time)}</span></span></td>
                  <td data-label="Anlass" className={`font-semibold ${past ? '' : 'text-slate-900'}`}>
                    {g.title}
                    {g.anmeldung_token && !past ? <span className="block text-xs font-normal text-slate-500">{(s.signups[String(g.id)] || []).length} per Link angemeldet</span> : null}
                  </td>
                  <td data-label="Benötigt">mind. {g.seniors} Leiter, {g.juniors} weitere Minis</td>
                  <td data-label="Status">{past ? <span className="text-sm text-slate-400">Vergangen</span> : <StatusBadge status={serviceStatus(s, g)} />}</td>
                  <td className="text-right cell-actions"><button onClick={(e) => { e.stopPropagation(); deleteGottesdienst(g.id); }} className="btn btn-danger btn-sm">Löschen</button></td>
                </tr>
              );
            })}
            {sorted.length === 0 && (
              <tr style={{ cursor: 'default' }}><td className="text-slate-500" style={{ padding: '1.5rem 1rem' }}>Noch keine Gottesdienste geplant. Lege den ersten mit „Gottesdienst hinzufügen" an.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
