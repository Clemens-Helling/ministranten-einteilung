import { useState } from 'react';
import { getState, useApp } from '../store';
import { applyTemplateToExisting, resetTemplates, saveTemplatesFromForm } from '../actions';
import { TEMPLATE_KEYS, templatesToForm, type TemplateForm, type TemplateFormEntry } from '../logic/templates';
import type { TemplateKey } from '../types';

function Cards() {
  const { templates } = useApp();
  const [form, setForm] = useState<TemplateForm>(() => templatesToForm(templates));
  const [nonce, setNonce] = useState(0);
  const set = (k: TemplateKey, patch: Partial<TemplateFormEntry>) => setForm((f) => ({ ...f, [k]: { ...f[k], ...patch } }));

  return (
    <div key={nonce} className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {TEMPLATE_KEYS.map((key) => {
          const t = templates[key], f = form[key];
          return (
            <div key={key} className="panel panel-pad space-y-4">
              <h3 className="panel-title">{t.label}</h3>
              <div><label className="label">Anlass / Titel</label>
                <input type="text" value={f.title} onChange={(e) => set(key, { title: e.target.value })} className="field" /></div>
              <div><label className="label">Uhrzeit</label>
                <input type="time" value={f.time} onChange={(e) => set(key, { time: e.target.value })} className="field" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Leiter (mindestens)</label>
                  <input type="number" min={0} value={f.seniors} onChange={(e) => set(key, { seniors: e.target.value })} className="field" /></div>
                <div><label className="label">Weitere Minis</label>
                  <input type="number" min={0} value={f.juniors} onChange={(e) => set(key, { juniors: e.target.value })} className="field" /></div>
              </div>
              <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
                <input type="checkbox" checked={f.allMinis} onChange={(e) => set(key, { allMinis: e.target.checked })} className="h-4 w-4" />
                Alle verfügbaren Minis einsetzen
              </label>
              {t.weekday === null ? <p className="hint">Gilt nur, wenn du sie beim Anlegen unter „Vorlage" auswählst.</p> : (
                <>
                  <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={f.autoApply} onChange={(e) => set(key, { autoApply: e.target.checked })} className="h-4 w-4 mt-0.5" />
                    <span>Automatisch auf alle Gottesdienste am {t.label} anwenden</span>
                  </label>
                  <button type="button" onClick={() => applyTemplateToExisting(key, form)} className="btn btn-secondary btn-sm">Anzahl bei bestehenden {t.label}-Gottesdiensten anwenden</button>
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button onClick={() => saveTemplatesFromForm(form, true)} className="btn btn-primary">Vorlagen speichern</button>
        <button onClick={() => { if (resetTemplates()) { setForm(templatesToForm(getState().templates)); setNonce((n) => n + 1); } }} className="btn btn-quiet">Auf Standard zurücksetzen</button>
      </div>
    </div>
  );
}

export function Vorlagen() {
  return (
    <section className="space-y-6">
      <div className="page-head">
        <div>
          <h2 className="page-title">Vorlagen</h2>
          <p className="page-sub">Sonntag und Freitag gelten standardmäßig für alle Gottesdienste an diesem Wochentag, beim Anlegen und bei der Einteilung. Das lässt sich pro Vorlage abschalten. Die Vorlagen werden in diesem Browser gespeichert.</p>
        </div>
      </div>
      <Cards />
    </section>
  );
}
