// Gottesdienst anlegen. Bleibt wie im Original eingehängt: Eingaben bleiben nach dem Schließen erhalten,
// beim Öffnen wird nur die Vorlagen-Auswahl zurückgesetzt.
import { useEffect, useState } from 'react';
import { Modal } from '../components/Modal';
import { useApp } from '../store';
import { closeModals } from '../data';
import { saveGottesdienst } from '../actions';
import { nextWeekdayDate } from '../logic/dates';
import { getAutoTemplateKey } from '../logic/templates';
import type { TemplateKey } from '../types';

export function GottesdienstModal() {
  const s = useApp();
  const open = s.modal?.type === 'gottesdienst';
  const seq = s.modal?.type === 'gottesdienst' ? s.modal.seq : 0;
  const [template, setTemplate] = useState<TemplateKey | ''>('');
  const [title, setTitle] = useState('Hl. Messe');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('10:00');
  const [seniors, setSeniors] = useState('1');
  const [juniors, setJuniors] = useState('2');

  useEffect(() => { if (open) setTemplate(''); }, [open, seq]);
  if (!open) return null;

  const apply = (key: TemplateKey | '', currentDate: string) => {
    const t = key ? s.templates[key] : undefined;
    if (!t) return;
    setTitle(t.title); setTime(t.time); setSeniors(String(t.seniors)); setJuniors(String(t.juniors));
    // Datum nur vorbelegen, wenn noch keines gewählt ist
    if (t.weekday !== null && !currentDate) setDate(nextWeekdayDate(t.weekday));
  };
  // Beim Ändern des Datums: passende Standard-Vorlage automatisch anwenden
  const onDate = (v: string) => {
    setDate(v);
    if (template) return;
    const key = getAutoTemplateKey(s.templates, v);
    if (!key) return;
    setTemplate(key);
    apply(key, v);
  };

  return (
    <Modal>
      <h3 className="modal-title">Gottesdienst anlegen</h3>
      <div>
        <label className="label" htmlFor="g-template">Vorlage</label>
        <select id="g-template" className="field" value={template} onChange={(e) => { const k = e.target.value as TemplateKey | ''; setTemplate(k); apply(k, date); }}>
          <option value="">Ohne Vorlage</option>
          <option value="sonntag">Sonntag</option>
          <option value="freitag">Freitag</option>
          <option value="hochfest">Hochfest</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="g-title">Anlass / Titel</label>
        <input type="text" id="g-title" className="field" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div><label className="label" htmlFor="g-date">Datum</label><input type="date" id="g-date" className="field" value={date} onChange={(e) => onDate(e.target.value)} /></div>
        <div><label className="label" htmlFor="g-time">Uhrzeit</label><input type="time" id="g-time" className="field" value={time} onChange={(e) => setTime(e.target.value)} /></div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div><label className="label" htmlFor="g-seniors">Leiter (mindestens)</label><input type="number" id="g-seniors" min={0} className="field" value={seniors} onChange={(e) => setSeniors(e.target.value)} /></div>
        <div><label className="label" htmlFor="g-juniors">Weitere Minis</label><input type="number" id="g-juniors" min={0} className="field" value={juniors} onChange={(e) => setJuniors(e.target.value)} /></div>
      </div>
      <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
        <button onClick={closeModals} className="btn btn-quiet">Abbrechen</button>
        <button onClick={() => saveGottesdienst({ title, date, time, seniors, juniors })} className="btn btn-primary">Speichern</button>
      </div>
    </Modal>
  );
}
