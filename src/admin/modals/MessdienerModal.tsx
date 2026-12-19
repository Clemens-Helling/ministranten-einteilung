import { useRef, useState } from 'react';
import { Modal } from '../components/Modal';
import { RoleDot } from '../components/Badges';
import { getState, useApp } from '../store';
import { closeModals } from '../data';
import { saveMessdiener } from '../actions';
import { normalizeSearch } from '../logic/dates';
import { partnerIds } from '../logic/availability';
import { randomPin } from '../logic/random';
import type { MessdienerType } from '../types';

const DAYS: Array<[number, string, string]> = [[1, 'Mo', 'Montag'], [2, 'Di', 'Dienstag'], [3, 'Mi', 'Mittwoch'], [4, 'Do', 'Donnerstag'], [5, 'Fr', 'Freitag'], [6, 'Sa', 'Samstag'], [0, 'So', 'Sonntag']];

export function MessdienerModal({ id }: { id: string | null }) {
  const s = useApp();
  const m = id ? getState().messdiener.find((x) => String(x.id) === String(id)) : null;
  const [name, setName] = useState(m ? m.name : '');
  const [type, setType] = useState<MessdienerType>(m ? m.type : 'Senior');
  const [days, setDays] = useState<number[]>(() => (m ? (m.days || []) : []));
  const [partners, setPartners] = useState<string[]>(() => partnerIds(m));
  const [pin, setPin] = useState('');
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const [suggVisible, setSuggVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const selfId = m ? String(m.id) : null;

  const matches = (() => {
    const q = normalizeSearch(query.trim());
    return s.messdiener
      .filter((x) => String(x.id) !== selfId && !partners.includes(String(x.id)))
      .filter((x) => !q || normalizeSearch(x.name).includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  })();
  const hi = Math.min(highlight, matches.length - 1);

  const addPartner = (pid: string) => {
    pid = String(pid);
    setPartners((p) => (p.includes(pid) ? p : [...p, pid]));
    setQuery(''); setHighlight(0); setSuggVisible(true);
    inputRef.current?.focus();
  };
  const removePartner = (pid: string) => setPartners((p) => p.filter((x) => x !== String(pid)));

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHighlight(Math.min(highlight + 1, Math.max(matches.length - 1, 0))); setSuggVisible(true); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHighlight(Math.max(highlight - 1, 0)); setSuggVisible(true); }
    else if (e.key === 'Enter') { e.preventDefault(); if (matches[highlight]) addPartner(matches[highlight].id); }
    else if (e.key === 'Escape') { setSuggVisible(false); }
    else if (e.key === 'Backspace' && query === '' && partners.length) { removePartner(partners[partners.length - 1]); }
  };

  const pinChanged = !!(m && s.pinChanged[String(m.id)]);
  const pinKnown = !!(m && (s.pins[String(m.id)] || pinChanged));

  return (
    <Modal>
      <h3 className="modal-title">{m ? 'Messdiener bearbeiten' : 'Messdiener hinzufügen'}</h3>
      <div>
        <label className="label" htmlFor="m-name">Vollständiger Name</label>
        <input type="text" id="m-name" className="field" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="m-type">Rolle</label>
        <select id="m-type" className="field" value={type} onChange={(e) => setType(e.target.value as MessdienerType)}>
          <option value="Senior">Leiter</option>
          <option value="Junior">Kind</option>
        </select>
      </div>
      <div>
        <span className="label">Verfügbare Wochentage</span>
        <div className="flex flex-wrap gap-1.5">
          {DAYS.map(([v, short, long]) => (
            <label key={v} className="daypick" title={long}>
              <input type="checkbox" checked={days.includes(v)} onChange={(e) => setDays((d) => (e.target.checked ? [...d, v] : d.filter((x) => x !== v)))} />
              <span>{short}</span>
            </label>
          ))}
        </div>
      </div>
      <div>
        <label className="label" htmlFor="m-partner-input">Wird eingeteilt mit</label>
        <p className="hint mb-2">Diese Minis kommen bei der automatischen Einteilung zusammen in einen Gottesdienst, sofern beide an dem Tag verfügbar sind. Die Zuordnung gilt für beide Seiten.</p>
        <div className="field field-group !p-2" onClick={() => inputRef.current?.focus()}>
          <div className="flex flex-wrap gap-1.5">
            {partners.map((pid) => {
              const x = s.messdiener.find((mm) => String(mm.id) === pid);
              if (!x) return null;
              return (
                <span key={pid} className="chip" style={{ paddingRight: '0.25rem' }}>
                  <RoleDot type={x.type} />{x.name}
                  <button type="button" onClick={(e) => { e.stopPropagation(); removePartner(pid); }} className="w-5 h-5 rounded-full hover:bg-black/10 leading-none text-slate-500" aria-label={`${x.name} entfernen`}>×</button>
                </span>
              );
            })}
          </div>
          <input ref={inputRef} type="text" id="m-partner-input" autoComplete="off" placeholder="Name eingeben, um Minis zu suchen …" className="w-full mt-1 px-1 py-1 text-sm bg-transparent focus:outline-none"
            value={query}
            onFocus={() => { setHighlight(0); setSuggVisible(true); }}
            onChange={(e) => { setQuery(e.target.value); setHighlight(0); setSuggVisible(true); }}
            onBlur={() => setTimeout(() => setSuggVisible(false), 120)}
            onKeyDown={onKeyDown} />
        </div>
        {suggVisible && (
          <div className="mt-1 border border-slate-200 rounded-lg bg-white shadow-sm max-h-40 overflow-y-auto">
            {matches.length === 0
              ? <p className="px-3 py-2 text-xs text-slate-400">{query.trim() !== '' ? 'Kein passender Mini gefunden.' : 'Keine weiteren Minis vorhanden.'}</p>
              : matches.map((x, i) => (
                // mousedown statt click, damit das Eingabefeld seinen Fokus behält
                <div key={x.id} onMouseDown={(e) => { e.preventDefault(); addPartner(String(x.id)); }}
                  className={`flex items-center justify-between px-3 py-2 text-sm cursor-pointer ${i === hi ? 'bg-brand-50' : 'hover:bg-slate-50'}`}>
                  <span className="inline-flex items-center gap-2"><RoleDot type={x.type} />{x.name}</span>
                  <span className="text-xs text-slate-400">{x.type === 'Senior' ? 'Leiter' : 'Kind'}</span>
                </div>
              ))}
          </div>
        )}
      </div>
      <div>
        <label className="label" htmlFor="m-pin">PIN für die Mini-Seite</label>
        <div className="flex gap-2">
          <input type="text" id="m-pin" inputMode="numeric" maxLength={4} placeholder={pinKnown ? 'unverändert' : '4 Ziffern'} className="field w-32 font-mono tracking-widest" value={pin} onChange={(e) => setPin(e.target.value)} />
          <button type="button" onClick={() => setPin(randomPin())} className="btn btn-secondary">Neu erzeugen</button>
        </div>
        <p className="hint mt-1.5">{pinChanged
          ? 'Dieser Mini hat seine PIN selbst geändert. Du kannst sie nicht sehen, aber mit „Neu erzeugen" eine neue vergeben.'
          : 'Diese PIN teilst du dem Mini mit. Leer lassen: eine vorhandene PIN bleibt, sonst wird automatisch eine erzeugt.'}</p>
      </div>
      <div className="flex justify-end gap-2 pt-4 border-t border-slate-100">
        <button onClick={closeModals} className="btn btn-quiet">Abbrechen</button>
        <button onClick={() => saveMessdiener({ name, type, days, partners, pinInput: pin }, m ? m.id : null)} className="btn btn-primary">Speichern</button>
      </div>
    </Modal>
  );
}
