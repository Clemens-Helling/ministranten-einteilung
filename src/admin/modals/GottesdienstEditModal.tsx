import { useEffect, useState } from 'react';
import { Modal } from '../components/Modal';
import { Icon } from '../components/Icon';
import { RoleDot } from '../components/Badges';
import { useApp } from '../store';
import { closeModals } from '../data';
import {
  copySignupLink, createSignupLink, deleteGottesdienstFromEdit, endSignupLink, periodServices, refreshSignups,
  saveGottesdienstEdit, signupUrl, toggleAttendance,
} from '../actions';
import { todayString } from '../logic/dates';
import { findAbsence, isAvailableOn } from '../logic/availability';
import { editFrequencyCounts } from '../logic/assign';
import { assignedPeople, openAssignment, openKindOf, OPEN_LABEL, type OpenKind } from '../logic/service';
import { OpenButtons } from '../components/OpenButtons';
import type { Messdiener, MessdienerType, TemplateKey } from '../types';

type Sel = Record<MessdienerType, string[]>;
const TYPES: MessdienerType[] = ['Senior', 'Junior'];

function AttendanceBox({ gid }: { gid: string }) {
  const s = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const g = s.gottesdienste.find((x) => String(x.id) === String(gid));
  if (!g || !(g.date <= todayString())) return null;
  const att = s.attendance[String(g.id)] || {};
  const assigned = new Set(assignedPeople(s, g).map((p) => String(p.id)));
  const people = [...s.messdiener].sort((a, b) => (Number(assigned.has(String(b.id))) - Number(assigned.has(String(a.id)))) || a.name.localeCompare(b.name));
  return (
    <div className="border-t border-slate-100 pt-4">
      <h4 className="serif text-lg font-semibold text-slate-900">Anwesenheit</h4>
      <p className="hint mt-1 mb-3">Wer war wirklich da? Änderungen gelten sofort.</p>
      <div className="border border-slate-200 rounded-xl p-2 max-h-56 overflow-y-auto">
        {people.map((m) => {
          const rec = att[String(m.id)];
          const tag = rec ? (rec.quelle === 'qr' ? `QR ${new Date(rec.zeit).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}` : 'nachgetragen') : '';
          return (
            <label key={m.id} className="flex items-center gap-2.5 text-sm py-1.5 px-1 rounded-md hover:bg-slate-50 cursor-pointer">
              <input type="checkbox" checked={!!rec} disabled={busy === String(m.id)} className="h-4 w-4"
                onChange={async (e) => { const c = e.target.checked; setBusy(String(m.id)); await toggleAttendance(g.id, m.id, c); setBusy(null); }} />
              <span className="text-slate-800">{m.name}</span>
              {assigned.has(String(m.id)) ? <span className="text-xs text-slate-500">eingeteilt</span> : null}
              {tag ? <span className="text-xs text-brand-700 ml-auto">{tag}</span> : null}
            </label>
          );
        })}
      </div>
    </div>
  );
}

function SignupBox({ gid, onAdopt }: { gid: string; onAdopt: (ids: string[]) => void }) {
  const s = useApp();
  const g = s.gottesdienste.find((x) => String(x.id) === String(gid));
  if (!g) return null;
  if (!g.anmeldung_token) {
    return <button type="button" onClick={() => createSignupLink(g.id)} className="btn btn-secondary btn-sm"><Icon name="plus" />Anmelde-Link erstellen</button>;
  }
  const ids = s.signups[String(g.id)] || [];
  const people = ids.map((id) => s.messdiener.find((m) => String(m.id) === String(id))).filter(Boolean) as Messdiener[];
  return (
    <>
      <p className="text-xs text-slate-500 break-all mb-2">{signupUrl(g.anmeldung_token)}</p>
      <div className="flex flex-wrap gap-2 mb-3">
        <button type="button" onClick={() => copySignupLink(g.anmeldung_token!)} className="btn btn-secondary btn-sm"><Icon name="copy" />Link kopieren</button>
        <button type="button" onClick={() => endSignupLink(g.id)} className="btn btn-quiet btn-sm">Link beenden</button>
      </div>
      <p className="label">{people.length === 0 ? 'Noch niemand angemeldet' : `${people.length} angemeldet`}</p>
      {people.length > 0 && (
        <>
          <div className="flex flex-wrap gap-1.5 mb-3">{people.map((m) => <span key={m.id} className="chip"><RoleDot type={m.type} />{m.name}</span>)}</div>
          <button type="button" onClick={() => onAdopt(people.map((m) => String(m.id)))} className="btn btn-primary btn-sm">In die Einteilung übernehmen</button>
        </>
      )}
    </>
  );
}

export function GottesdienstEditModal({ id }: { id: string }) {
  const s = useApp();
  const g0 = s.gottesdienste.find((x) => String(x.id) === String(id));
  const [template, setTemplate] = useState<TemplateKey | ''>('');
  const [title, setTitle] = useState(g0?.title || '');
  const [date, setDate] = useState(g0?.date || '');
  const [time, setTime] = useState(g0?.time || '');
  const [seniors, setSeniors] = useState(String(g0?.seniors ?? ''));
  const [juniors, setJuniors] = useState(String(g0?.juniors ?? ''));
  const [sel, setSel] = useState<Sel>(() => {
    const a = s.assignments[id] || { seniors: [], juniors: [] };
    return { Senior: (a.seniors || []).map((p) => String(p.id)), Junior: (a.juniors || []).map((p) => String(p.id)) };
  });

  const [openKind, setOpenKind] = useState<OpenKind | null>(() => openKindOf(s.assignments[id]));

  useEffect(() => { refreshSignups(id); }, [id]);

  const lists: Record<MessdienerType, Messdiener[]> = {
    Senior: s.messdiener.filter((m) => m.type === 'Senior'),
    Junior: s.messdiener.filter((m) => m.type === 'Junior'),
  };
  // Auswahl in der Reihenfolge der Liste (wie die angehakten Felder im Original)
  const selected = (type: MessdienerType) => lists[type].filter((m) => sel[type].includes(String(m.id)));
  const selIds = [...selected('Senior'), ...selected('Junior')].map((m) => String(m.id));

  const toggle = (type: MessdienerType, mid: string, on: boolean) =>
    setSel((p) => ({ ...p, [type]: on ? [...p[type], mid] : p[type].filter((x) => x !== mid) }));

  const selectAllAvailable = () => {
    setOpenKind(null);
    const ids = (type: MessdienerType) => lists[type].filter((m) => !date || isAvailableOn(s.absences, m, date)).map((m) => String(m.id));
    setSel({ Senior: ids('Senior'), Junior: ids('Junior') });
  };

  const applyTemplate = (key: TemplateKey | '') => {
    setTemplate(key);
    const t = key ? s.templates[key] : undefined;
    if (!t) return;
    setTitle(t.title); setTime(t.time); setSeniors(String(t.seniors)); setJuniors(String(t.juniors));
    if (t.allMinis) selectAllAvailable();
  };

  const need = { Senior: parseInt(seniors) || 0, Junior: parseInt(juniors) || 0 };
  const totalNeed = need.Senior + need.Junior;
  const totalHave = selIds.length;
  const freq = editFrequencyCounts(periodServices(), s.assignments, String(id), openKind ? [] : selIds);
  const confirmed = !!s.confirmedAssignments[String(id)];

  const adopt = (ids: string[]) => {
    setOpenKind(null);
    setSel((p) => {
      const n: Sel = { Senior: [...p.Senior], Junior: [...p.Junior] };
      ids.forEach((mid) => {
        const m = s.messdiener.find((x) => String(x.id) === String(mid));
        if (m && !n[m.type].includes(String(m.id))) n[m.type].push(String(m.id));
      });
      return n;
    });
  };

  return (
    <Modal className="max-w-lg space-y-5">
      <h3 className="modal-title">Gottesdienst bearbeiten</h3>
      <div>
        <label className="label" htmlFor="ge-template">Vorlage anwenden</label>
        <select id="ge-template" className="field" value={template} onChange={(e) => applyTemplate(e.target.value as TemplateKey | '')}>
          <option value="">Keine Änderung</option>
          <option value="sonntag">Sonntag</option>
          <option value="freitag">Freitag</option>
          <option value="hochfest">Hochfest</option>
        </select>
        <p className="hint mt-1.5">Übernimmt Titel, Uhrzeit und Anzahl aus der Vorlage. Erst mit „Speichern" gilt es.</p>
      </div>
      <div>
        <label className="label" htmlFor="ge-title">Anlass / Titel</label>
        <input type="text" id="ge-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div><label className="label" htmlFor="ge-date">Datum</label><input type="date" id="ge-date" className="field" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div><label className="label" htmlFor="ge-time">Uhrzeit</label><input type="time" id="ge-time" className="field" value={time} onChange={(e) => setTime(e.target.value)} /></div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div><label className="label" htmlFor="ge-seniors">Leiter (mindestens)</label><input type="number" id="ge-seniors" min={0} className="field" value={seniors} onChange={(e) => setSeniors(e.target.value)} /></div>
        <div><label className="label" htmlFor="ge-juniors">Weitere Minis</label><input type="number" id="ge-juniors" min={0} className="field" value={juniors} onChange={(e) => setJuniors(e.target.value)} /></div>
      </div>

      <AttendanceBox gid={id} />

      <div className="border-t border-slate-100 pt-4">
        <h4 className="serif text-lg font-semibold text-slate-900">Anmeldung per Link</h4>
        <p className="hint mt-1 mb-3">Für Beerdigungen, Hochzeiten und Ähnliches: Minis mit Zeit tragen sich über einen Link selbst ein.</p>
        <div><SignupBox gid={id} onAdopt={adopt} /></div>
      </div>

      <div className="border-t border-slate-100 pt-4">
        <div className="flex justify-between items-center mb-3">
          <h4 className="serif text-lg font-semibold text-slate-900">Einteilung</h4>
          <button type="button" onClick={selectAllAvailable} className="btn btn-quiet btn-sm">Alle verfügbaren einsetzen</button>
        </div>
        <div className="flex flex-wrap gap-2 mb-3">
          <OpenButtons active={openKind} onToggle={(kind) => setOpenKind((k) => (k === kind ? null : kind))} />
        </div>
        {openKind && <p className="hint mb-3">Im Plan steht nur „{OPEN_LABEL[openKind]}“, ohne Namen. Erst mit „Speichern" gilt es.</p>}
        <p className={openKind ? 'hidden' : 'hint mb-3'}>Die Häufigkeit zeigt, wie oft jede Person im aktuell gewählten Einteilungszeitraum eingeplant ist. Die Messe, die du gerade bearbeitest, wird mitgezählt.</p>
        <div className={openKind ? 'hidden' : 'grid grid-cols-1 sm:grid-cols-2 gap-4'}>
          {TYPES.map((type) => (
            <div key={type}>
              <div className="flex flex-wrap justify-between items-baseline gap-x-3 gap-y-0.5 mb-1.5">
                <span className="label !mb-0 flex items-center gap-2"><span className={`dot ${type === 'Senior' ? 'dot-senior' : 'dot-junior'}`} />{type === 'Senior' ? 'Leiter' : 'Kinder'}</span>
                {type === 'Senior'
                  ? <span className={'text-xs font-semibold ' + (selected('Senior').length >= need.Senior ? 'text-emerald-700' : 'text-amber-700')}>{`${selected('Senior').length} ausgewählt, mindestens ${need.Senior}`}</span>
                  : <span className={'text-xs font-semibold ' + (totalHave === totalNeed ? 'text-emerald-700' : 'text-amber-700')}>{`${selected('Junior').length} ausgewählt · insgesamt ${totalHave} von ${totalNeed}`}</span>}
              </div>
              <div className="border border-slate-200 rounded-xl p-2 max-h-48 overflow-y-auto">
                {lists[type].length === 0 ? <p className="text-xs text-slate-400">Keine Einträge vorhanden.</p> : lists[type].map((m) => {
                  const absence = date ? findAbsence(s.absences, m, date) : null;
                  const available = !date || isAvailableOn(s.absences, m, date);
                  const count = freq.get(String(m.id)) || 0;
                  return (
                    <label key={m.id} className="flex items-center gap-2.5 text-sm py-1.5 px-1 rounded-md hover:bg-slate-50 cursor-pointer">
                      <input type="checkbox" value={m.id} checked={sel[type].includes(String(m.id))} onChange={(e) => toggle(type, String(m.id), e.target.checked)} className="h-4 w-4" />
                      <span className="min-w-0">
                        <span className={'block ' + (available ? 'text-slate-800' : 'text-slate-400')}>{m.name}</span>
                        {available ? null : <span className="block text-xs text-amber-700">{absence ? 'abwesend' + (absence.grund ? ': ' + absence.grund : '') : 'an diesem Tag nicht verfügbar'}</span>}
                      </span>
                      <span className="ml-auto shrink-0 text-xs text-slate-500">{`${count} ${count === 1 ? 'Einsatz' : 'Einsätze'}`}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        {confirmed && <p className="hint mt-3">Diese Einteilung ist bestätigt. Änderungen an den Minis werden beim Speichern auch in der Statistik übernommen.</p>}
      </div>

      <div className="flex flex-wrap justify-between gap-3 pt-4 border-t border-slate-100">
        <button onClick={() => deleteGottesdienstFromEdit(id)} className="btn btn-danger">Löschen</button>
        <div className="flex gap-2">
          <button onClick={closeModals} className="btn btn-quiet">Abbrechen</button>
          <button onClick={() => saveGottesdienstEdit(id, { title, date, time, seniors, juniors }, openKind ? { Senior: openAssignment(openKind).seniors, Junior: openAssignment(openKind).juniors } : { Senior: selected('Senior'), Junior: selected('Junior') })} className="btn btn-primary">Speichern</button>
        </div>
      </div>
    </Modal>
  );
}
