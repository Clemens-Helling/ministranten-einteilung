import { useState } from 'react';
import type { FormEvent } from 'react';
import { rpc } from '../lib/rpc';
import { errorText } from '../lib/errors';
import { formatDate, todayIso } from '../lib/format';
import { useMessage, useMini } from '../context';
import type { Absence, AbsenceListResult } from '../types';

function Eintrag({ a, onChange }: { a: Absence; onChange: (list: Absence[]) => void }) {
  const { session } = useMini();
  const showMessage = useMessage();
  const [busy, setBusy] = useState(false);
  async function remove() {
    showMessage('');
    setBusy(true);
    const { data, error } = await rpc<AbsenceListResult>('absence_delete', { p_id: session.id, p_pin: session.pin, p_abs_id: a.id });
    if (error || !data || !data.ok) { setBusy(false); showMessage(errorText(data && data.error), 'error'); return; }
    onChange(data.abwesenheiten);
  }
  return (
    <li className="py-3 flex items-center justify-between gap-3">
      <span className="text-sm text-slate-800">
        {a.von === a.bis ? formatDate(a.von) : `${formatDate(a.von)} – ${formatDate(a.bis)}`}
        {a.grund && <span className="block text-xs text-slate-500">{a.grund}</span>}
      </span>
      <button type="button" className="btn btn-danger btn-sm shrink-0" disabled={busy} onClick={() => void remove()}>Löschen</button>
    </li>
  );
}

/** Abwesenheit eintragen und eigene Abwesenheiten verwalten. */
export function AbsenceView({ absences, setAbsences }: { absences: Absence[]; setAbsences: (list: Absence[]) => void }) {
  const { session } = useMini();
  const showMessage = useMessage();
  const [von, setVon] = useState('');
  const [bis, setBis] = useState('');
  const [grund, setGrund] = useState('');
  const [busy, setBusy] = useState(false);

  // „Bis“ folgt automatisch dem Startdatum, solange es nicht schon früher liegt
  function changeVon(v: string) {
    setVon(v);
    if (v && (!bis || bis < v)) setBis(v);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    showMessage('');
    const g = grund.trim();
    if (!von || !bis || bis < von) { showMessage(errorText('dates'), 'error'); return; }
    if (!g) { showMessage(errorText('grund'), 'error'); return; }
    setBusy(true);
    const { data, error } = await rpc<AbsenceListResult>('absence_add', { p_id: session.id, p_pin: session.pin, p_von: von, p_bis: bis, p_grund: g });
    setBusy(false);
    if (error || !data) { showMessage(errorText(), 'error'); return; }
    if (!data.ok) { showMessage(errorText(data.error), 'error'); return; }
    setVon(''); setBis(''); setGrund('');
    setAbsences(data.abwesenheiten);
    showMessage('Gespeichert. Danke für die Info!', 'ok');
  }

  return (
    <>
      <form id="add-form" className="panel panel-pad space-y-4" onSubmit={(e) => void submit(e)}>
        <h2 className="panel-title">Abwesenheit eintragen</h2>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="von" className="label">Von</label>
            <input id="von" type="date" required className="field" min={todayIso()} value={von} onChange={(e) => changeVon(e.target.value)} />
          </div>
          <div>
            <label htmlFor="bis" className="label">Bis (einschließlich)</label>
            <input id="bis" type="date" required className="field" min={von || todayIso()} value={bis} onChange={(e) => setBis(e.target.value)} />
          </div>
        </div>
        <p className="hint -mt-2">Nur ein Tag? Dann wähle zweimal dasselbe Datum.</p>
        <div>
          <label htmlFor="grund" className="label">Grund</label>
          <input id="grund" type="text" required maxLength={100} list="grund-vorschlaege" autoComplete="off"
            placeholder="z. B. Urlaub, Schule, Familie" className="field" value={grund} onChange={(e) => setGrund(e.target.value)} />
          <datalist id="grund-vorschlaege">
            <option value="Urlaub" /><option value="Ferien" /><option value="Schule / Prüfung" />
            <option value="Familie" /><option value="Krank" /><option value="Sonstiges" />
          </datalist>
          <p className="hint mt-1">Bitte kurz und allgemein, ohne Einzelheiten zu Krankheiten. Die Leiter sehen den Grund.</p>
        </div>
        <button id="add-btn" type="submit" className="btn btn-primary btn-block" disabled={busy}>Eintragen</button>
      </form>

      <div className="panel panel-pad">
        <h2 className="panel-title mb-2">Meine Abwesenheiten</h2>
        <ul id="list" className="divide-y divide-slate-100">
          {!absences.length && <li className="py-3 text-sm text-slate-500">Keine Abwesenheiten eingetragen.</li>}
          {absences.map((a) => <Eintrag key={String(a.id)} a={a} onChange={setAbsences} />)}
        </ul>
      </div>
    </>
  );
}
