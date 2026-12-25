import { useEffect } from 'react';
import { useApp } from '../store';
import { Icon } from '../components/Icon';
import { RoleDot } from '../components/Badges';
import {
  absenceUrl, copyAbsenceUrl, deleteMessdiener, deleteUser, generateMissingPins, loadUsers, openMessdienerModal,
  openSlipsModal, openUserModal, resetPin, resetUserPassword, setUserRole, togglePin,
} from '../actions';
import { dayNames, shortDate, weekdayShort } from '../logic/dates';
import { partnerIds } from '../logic/availability';
import type { Messdiener as M } from '../types';

const dayOrder = [1, 2, 3, 4, 5, 6, 0];

function PinCell({ id }: { id: string }) {
  const s = useApp();
  const sid = String(id), pin = s.pins[sid];
  const reset = <button className="btn btn-quiet btn-sm" onClick={() => resetPin(sid)}>Neu</button>;
  if (s.pinChanged[sid]) return <span className="inline-flex items-center gap-2"><span className="badge badge-ok">selbst geändert</span>{reset}</span>;
  if (!pin) return <span className="text-slate-400">–</span>;
  const shown = s.revealedPins.includes(sid);
  return (
    <span className="inline-flex items-center gap-2">
      <button className="font-mono tracking-widest" onClick={() => togglePin(sid)} title={shown ? 'Verbergen' : 'Anzeigen'} aria-label={`PIN ${shown ? 'verbergen' : 'anzeigen'}`}>{shown ? pin : '••••'}</button>
      {reset}
    </span>
  );
}

function partnerNames(all: M[], m: M): string {
  return partnerIds(m).map((id) => all.find((x) => String(x.id) === id)).filter(Boolean).map((x) => x!.name).join(', ');
}

export function Messdiener() {
  const s = useApp();
  const admin = s.role === 'admin';

  // Leiter-Zugänge laden (auch, sobald die Rolle "admin" feststeht)
  useEffect(() => { if (admin) loadUsers(); }, [admin]);

  return (
    <section className="space-y-6">
      <div className="page-head">
        <div>
          <h2 className="page-title">Messdiener</h2>
          <p className="page-sub">Wer dabei ist, an welchen Tagen sie können und mit wem sie zusammen eingeteilt werden.</p>
        </div>
        {admin && (
          <div className="flex flex-wrap gap-2">
            <button onClick={openSlipsModal} className="btn btn-secondary"><Icon name="export" />PIN-Zettel als PDF</button>
            <button onClick={generateMissingPins} className="btn btn-secondary"><Icon name="key" />Fehlende PINs erzeugen</button>
            <button onClick={() => openMessdienerModal()} className="btn btn-primary"><Icon name="plus" />Messdiener hinzufügen</button>
          </div>
        )}
      </div>
      {admin && (
        <div className="panel panel-pad flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900">Mini-Seite (Dienste, Abwesenheit, Kalender)</p>
            <p className="text-xs text-slate-500 break-all mt-0.5">{absenceUrl()}</p>
          </div>
          <button onClick={copyAbsenceUrl} className="btn btn-secondary btn-sm"><Icon name="copy" />Link kopieren</button>
        </div>
      )}
      <div className="panel overflow-hidden">
        <table className="table-clean responsive-table">
          <thead>
            <tr>
              <th>Name</th><th>Rolle</th><th>Verfügbare Tage</th><th>Zusammen mit</th>
              {admin && <th>PIN</th>}
              {admin && <th className="text-right"><span className="sr-only">Aktionen</span></th>}
            </tr>
          </thead>
          <tbody>
            {s.messdiener.map((m) => {
              const days = dayOrder.filter((d) => (m.days || []).includes(d));
              const partners = partnerNames(s.messdiener, m);
              return (
                <tr key={m.id} {...(admin ? { onClick: () => openMessdienerModal(m.id), title: 'Zum Bearbeiten klicken' } : { style: { cursor: 'default' } })}>
                  <td data-label="Name" className="font-semibold text-slate-900">{m.name}</td>
                  <td data-label="Rolle"><span className="inline-flex items-center gap-2"><RoleDot type={m.type} />{m.type === 'Senior' ? 'Leiter' : 'Kind'}</span></td>
                  <td data-label="Verfügbar"><span className="inline-flex flex-wrap gap-1">{days.length ? days.map((d) => <span key={d} className="daychip" title={dayNames[d]}>{weekdayShort[d]}</span>) : <span className="text-slate-400">–</span>}</span></td>
                  <td data-label="Zusammen mit">{partners || <span className="text-slate-400">–</span>}</td>
                  {admin && <td data-label="PIN" onClick={(e) => e.stopPropagation()}><PinCell id={m.id} /></td>}
                  {admin && <td className="text-right cell-actions"><button onClick={(e) => { e.stopPropagation(); deleteMessdiener(m.id); }} className="btn btn-danger btn-sm">Löschen</button></td>}
                </tr>
              );
            })}
            {s.messdiener.length === 0 && (
              <tr style={{ cursor: 'default' }}><td className="text-slate-500" style={{ padding: '1.5rem 1rem' }}>Noch keine Messdiener angelegt.{admin ? ' Lege den ersten mit „Messdiener hinzufügen" an.' : ''}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {admin && (
        <div className="panel overflow-hidden">
          <div className="px-5 pt-5 pb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="panel-title">Leiter-Zugänge</p>
              <p className="hint mt-1">Wer sich in dieser App anmelden darf. Admins verwalten Messdiener, Leiter teilen nur ein.</p>
            </div>
            <button onClick={openUserModal} className="btn btn-primary btn-sm"><Icon name="plus" />Zugang anlegen</button>
          </div>
          <div>
            {s.usersError !== null
              ? <p className="px-5 pb-5 text-sm text-slate-500">{s.usersError}</p>
              : s.users && (s.users.length === 0
                ? <p className="px-5 pb-5 text-sm text-slate-500">Noch keine Zugänge.</p>
                : s.users.map((u) => (
                  <div key={u.id} className="row row-static flex-wrap">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900 break-all">{u.email}{u.self ? <> <span className="font-normal text-slate-500">(du)</span></> : null}</p>
                      <p className="text-xs text-slate-500">{u.last_sign_in_at ? 'Zuletzt angemeldet am ' + shortDate(u.last_sign_in_at) : 'Noch nie angemeldet'}</p>
                    </div>
                    <select className="field" style={{ width: 'auto' }} value={u.rolle === 'admin' ? 'admin' : 'leiter'} onChange={(e) => setUserRole(u.email, e.target.value)} aria-label={`Rolle von ${u.email}`}>
                      <option value="leiter">Leiter</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button className="btn btn-secondary btn-sm" onClick={() => resetUserPassword(u.id)}>Neues Passwort</button>
                    {u.self ? null : <button className="btn btn-danger btn-sm" onClick={() => deleteUser(u.id)}>Löschen</button>}
                  </div>
                )))}
          </div>
        </div>
      )}
    </section>
  );
}
