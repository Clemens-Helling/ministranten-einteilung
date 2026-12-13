import { useState } from 'react';
import { Modal } from '../components/Modal';
import { Icon } from '../components/Icon';
import { useApp } from '../store';
import { closeModals } from '../data';
import { printSlips } from '../components/print';
import { toast } from '../../lib/toast';

export function SlipsModal() {
  const s = useApp();
  const enabled = s.messdiener.filter((m) => !!s.pins[String(m.id)]).map((m) => String(m.id));
  const [checked, setChecked] = useState<string[]>(enabled);
  const count = checked.filter((id) => enabled.includes(id)).length;

  const toggleAll = () => setChecked(enabled.every((id) => checked.includes(id)) ? [] : enabled);
  const print = () => {
    const people = s.messdiener.filter((m) => enabled.includes(String(m.id)) && checked.includes(String(m.id)));
    if (!people.length) { toast('Bitte wähle mindestens einen Mini aus.'); return; }
    printSlips(people);
  };

  return (
    <Modal className="max-w-md space-y-4">
      <h3 className="modal-title">Zettel drucken</h3>
      <p className="hint">Schneidefertige Zettel mit Name, PIN und QR-Code zur Mini-Seite für die erste Anmeldung. Acht Zettel pro A4-Seite. Im Druckdialog kannst du auch „Als PDF speichern" wählen.</p>
      <div className="flex justify-between items-center">
        <span className="text-sm text-slate-600">{count} Zettel ausgewählt</span>
        <button type="button" onClick={toggleAll} className="btn btn-quiet btn-sm">Alle an/aus</button>
      </div>
      <div className="border border-slate-200 rounded-xl p-2 max-h-72 overflow-y-auto">
        {s.messdiener.map((m) => {
          const sid = String(m.id), ok = !!s.pins[sid];
          const note = s.pinChanged[sid] ? 'PIN selbst geändert, erst mit „Neu" zurücksetzen' : (ok ? '' : 'noch keine PIN');
          return (
            <label key={m.id} className={`flex items-center gap-2.5 text-sm py-1.5 px-1 rounded-md ${ok ? 'hover:bg-slate-50 cursor-pointer' : 'opacity-60'}`}>
              <input type="checkbox" value={sid} checked={ok && checked.includes(sid)} disabled={!ok} className="h-4 w-4"
                onChange={(e) => setChecked((c) => (e.target.checked ? [...c, sid] : c.filter((x) => x !== sid)))} />
              <span className="text-slate-800">{m.name}</span>
              {note ? <span className="text-xs text-amber-700 ml-auto text-right">{note}</span> : null}
            </label>
          );
        })}
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button onClick={closeModals} className="btn btn-quiet">Abbrechen</button>
        <button onClick={print} className="btn btn-primary"><Icon name="export" />Drucken / PDF</button>
      </div>
    </Modal>
  );
}
