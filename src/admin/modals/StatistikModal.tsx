import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { toast } from '../../lib/toast';
import { getState, setState } from '../store';
import { closeModals, loadDataFromDB } from '../data';
import { saveCache } from '../cache';
import { Modal } from '../components/Modal';
import type { StatistikKorrektur } from '../types';

export function StatistikModal({ kind }: { kind: 'einteilung' | 'zuverlaessigkeit' }) {
  const s = getState();
  const [values, setValues] = useState<Record<string, { einsatz: number; geplant: number; da: number }>>(() => {
    const initial: Record<string, { einsatz: number; geplant: number; da: number }> = {};
    s.messdiener.forEach((m) => {
      const k = s.statistikKorrekturen[String(m.id)];
      initial[String(m.id)] = {
        einsatz: k?.einsatz_korrektur || 0,
        geplant: k?.geplant_korrektur || 0,
        da: k?.da_korrektur || 0,
      };
    });
    return initial;
  });

  const title = kind === 'einteilung' ? 'Einteilungsstatistik bearbeiten' : 'Zuverlässigkeitsstatistik bearbeiten';

  async function save() {
    const rows: StatistikKorrektur[] = s.messdiener.map((m) => {
      const id = String(m.id);
      const v = values[id] || { einsatz: 0, geplant: 0, da: 0 };
      const old = s.statistikKorrekturen[id];
      return {
        messdiener_id: id,
        einsatz_korrektur: kind === 'einteilung' ? v.einsatz : (old?.einsatz_korrektur || 0),
        geplant_korrektur: kind === 'zuverlaessigkeit' ? v.geplant : (old?.geplant_korrektur || 0),
        da_korrektur: kind === 'zuverlaessigkeit' ? v.da : (old?.da_korrektur || 0),
      };
    });
    const { error } = await supabase.from('statistik_korrekturen').upsert(rows);
    if (error) { toast('Speichern fehlgeschlagen: ' + error.message); return; }
    await loadDataFromDB();
    saveCache();
    closeModals();
    toast('Statistik angepasst.');
  }

  async function reset() {
    if (!confirm(kind === 'einteilung'
      ? 'Die gesamte bestätigte Einteilungsstatistik und ihre Korrekturen zurücksetzen? Die aktuellen Dienstpläne bleiben erhalten.'
      : 'Die gesamte Zuverlässigkeitsstatistik und ihre Korrekturen zurücksetzen? Erfasste Anwesenheiten werden gelöscht.')) return;

    if (kind === 'einteilung') {
      const { error } = await supabase.from('einteilung_statistik').delete().neq('gottesdienst_id', '');
      if (error) { toast('Zurücksetzen fehlgeschlagen: ' + error.message); return; }
      const ids = s.messdiener.map((m) => String(m.id));
      if (ids.length) {
        const { error: correctionError } = await supabase.from('statistik_korrekturen').update({ einsatz_korrektur: 0 }).in('messdiener_id', ids);
        if (correctionError) { toast('Korrekturen konnten nicht zurückgesetzt werden: ' + correctionError.message); return; }
      }
    } else {
      const { error } = await supabase.from('anwesenheit').delete().neq('gottesdienst_id', '');
      if (error) { toast('Zurücksetzen fehlgeschlagen: ' + error.message); return; }
      const ids = s.messdiener.map((m) => String(m.id));
      if (ids.length) {
        const { error: correctionError } = await supabase.from('statistik_korrekturen').update({ geplant_korrektur: 0, da_korrektur: 0 }).in('messdiener_id', ids);
        if (correctionError) { toast('Korrekturen konnten nicht zurückgesetzt werden: ' + correctionError.message); return; }
      }
    }

    await loadDataFromDB();
    saveCache();
    closeModals();
    toast(kind === 'einteilung' ? 'Einteilungsstatistik zurückgesetzt.' : 'Zuverlässigkeitsstatistik zurückgesetzt.');
  }

  function setValue(id: string, field: 'einsatz' | 'geplant' | 'da', raw: string) {
    const n = Number.parseInt(raw, 10);
    setValues((old) => ({ ...old, [id]: { ...(old[id] || { einsatz: 0, geplant: 0, da: 0 }), [field]: Number.isFinite(n) ? n : 0 } }));
  }

  return (
    <Modal className="max-w-lg space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="modal-title">{title}</h2>
          <p className="hint mt-1">Die Anpassung wird zur berechneten Statistik addiert bzw. abgezogen.</p>
        </div>
      </div>
      <div className="max-h-[58vh] overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
        {s.messdiener.map((m) => {
          const id = String(m.id);
          const v = values[id] || { einsatz: 0, geplant: 0, da: 0 };
          return (
            <div key={id} className="px-3 py-2.5 flex flex-col sm:flex-row sm:items-center gap-2">
              <span className="font-medium text-sm text-slate-900 min-w-0 flex-1">{m.name}</span>
              {kind === 'einteilung' ? (
                <label className="flex items-center gap-2 text-sm text-slate-600">Anpassung
                  <input type="number" className="field w-24 text-center" value={v.einsatz} onChange={(e) => setValue(id, 'einsatz', e.target.value)} />
                </label>
              ) : (
                <div className="flex gap-2">
                  <label className="flex items-center gap-2 text-sm text-slate-600">Geplant
                    <input type="number" className="field w-20 text-center" value={v.geplant} onChange={(e) => setValue(id, 'geplant', e.target.value)} />
                  </label>
                  <label className="flex items-center gap-2 text-sm text-slate-600">Da
                    <input type="number" className="field w-20 text-center" value={v.da} onChange={(e) => setValue(id, 'da', e.target.value)} />
                  </label>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-100">
        <button type="button" className="btn btn-danger btn-sm" onClick={() => void reset()}>Gesamt zurücksetzen</button>
        <div className="flex gap-2">
          <button type="button" className="btn btn-secondary" onClick={closeModals}>Abbrechen</button>
          <button type="button" className="btn btn-primary" onClick={() => void save()}>Speichern</button>
        </div>
      </div>
    </Modal>
  );
}
