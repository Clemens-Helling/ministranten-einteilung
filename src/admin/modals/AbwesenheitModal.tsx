import { useState } from 'react';
import { Modal } from '../components/Modal';
import { useApp } from '../store';
import { closeModals } from '../data';
import { ABSENCE_ME_KEY, deleteAbsence, saveAbsence } from '../actions';
import { formatDateShort, todayString } from '../logic/dates';
import { absenceCandidates, absenceRange, upcomingAbsencesOf } from '../logic/availability';

export function AbwesenheitModal({ personId }: { personId: string }) {
  const s = useApp();
  const admin = s.role === 'admin';
  const list = absenceCandidates(s.messdiener, admin);
  const [showPlaceholder] = useState(!personId);
  const [id, setId] = useState(personId);
  const [von, setVon] = useState('');
  const [bis, setBis] = useState('');
  const [grund, setGrund] = useState('');
  const [busy, setBusy] = useState(false);
  const today = todayString();

  const items = id ? upcomingAbsencesOf(s.absences, id) : [];

  const onPerson = (v: string) => {
    setId(v);
    try { if (v) localStorage.setItem(ABSENCE_ME_KEY, v); } catch { /* ignorieren */ }
  };
  // Wählt jemand "Von", springt "Bis" mit, damit ein einzelner Tag nur eine Eingabe braucht
  const onVon = (v: string) => {
    setVon(v);
    if (v && (!bis || bis < v)) setBis(v);
  };
  const save = async () => {
    setBusy(true);
    const ok = await saveAbsence({ id, von, bis, grund });
    setBusy(false);
    if (ok) { setVon(''); setBis(''); setGrund(''); }
  };

  return (
    <Modal className="max-w-md space-y-4">
      <h3 className="modal-title">Abwesenheit eintragen</h3>
      <div>
        <label className="label" htmlFor="ab-person">Wer ist abwesend?</label>
        <select id="ab-person" className="field" value={id} onChange={(e) => onPerson(e.target.value)}>
          {showPlaceholder && <option value="">Bitte wählen …</option>}
          {list.map((m) => <option key={m.id} value={String(m.id)}>{m.name}{admin && m.type !== 'Senior' ? ' (Kind)' : ''}</option>)}
        </select>
        <p className="hint mt-1">{admin ? 'Als Admin kannst du für alle eintragen.' : 'Wähle deinen Namen. Die Auswahl merkt sich dieses Gerät.'}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="ab-von">Von</label><input type="date" id="ab-von" className="field" min={today} value={von} onChange={(e) => onVon(e.target.value)} /></div>
        <div><label className="label" htmlFor="ab-bis">Bis (einschließlich)</label><input type="date" id="ab-bis" className="field" min={von || today} value={bis} onChange={(e) => setBis(e.target.value)} /></div>
      </div>
      <p className="hint -mt-2">Nur ein Tag? Dann wähle zweimal dasselbe Datum.</p>
      <div>
        <label className="label" htmlFor="ab-grund">Grund</label>
        <input type="text" id="ab-grund" className="field" maxLength={100} list="ab-grund-vorschlaege" autoComplete="off" placeholder="z. B. Urlaub, Schule, Familie" value={grund} onChange={(e) => setGrund(e.target.value)} />
        <datalist id="ab-grund-vorschlaege">
          <option value="Urlaub" /><option value="Ferien" /><option value="Schule / Prüfung" />
          <option value="Familie" /><option value="Krank" /><option value="Sonstiges" />
        </datalist>
        <p className="hint mt-1">Bitte kurz und allgemein, ohne Einzelheiten zu Krankheiten.</p>
      </div>
      <div className="flex justify-end gap-2">
        <button onClick={closeModals} className="btn btn-quiet">Schließen</button>
        <button disabled={busy} onClick={save} className="btn btn-primary">Eintragen</button>
      </div>
      <div className="border-t border-slate-100 pt-4">
        <p className="panel-title mb-1">Eingetragene Abwesenheiten</p>
        <div>
          {!id ? <p className="text-sm text-slate-500">Wähle oben eine Person aus.</p>
            : items.length === 0 ? <p className="text-sm text-slate-500">Keine Abwesenheiten eingetragen.</p>
            : items.map((a) => (
              <div key={String(a.id)} className="py-2.5 text-sm flex items-center justify-between gap-3 border-t border-slate-100 first:border-0">
                <span className="min-w-0">
                  <span className="block font-medium text-slate-800">{absenceRange(a, formatDateShort)}</span>
                  {a.grund ? <span className="block text-xs text-slate-500 truncate">{a.grund}</span> : null}
                </span>
                <button onClick={() => deleteAbsence(String(a.id))} className="btn btn-danger btn-sm shrink-0">Löschen</button>
              </div>
            ))}
        </div>
      </div>
    </Modal>
  );
}
