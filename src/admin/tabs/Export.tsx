import { useState } from 'react';
import { getState, useApp } from '../store';
import { Icon } from '../components/Icon';
import { periodServices } from '../actions';
import { whatsAppText } from '../logic/export';
import { printSchedule } from '../components/print';

function text(): string {
  const s = getState();
  return whatsAppText(s, s.templates, periodServices());
}

export function Export() {
  useApp();
  // Der Text wird beim Öffnen des Tabs erzeugt (wie im Original) und per Knopf neu
  const [out, setOut] = useState(text);
  return (
    <section className="space-y-6">
      <div className="page-head">
        <div>
          <h2 className="page-title">Export</h2>
          <p className="page-sub">Der Dienstplan für den eingestellten Zeitraum, als Text für WhatsApp oder als Tabelle zum Drucken.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setOut(text())} className="btn btn-secondary">Text neu erzeugen</button>
          <button onClick={() => printSchedule(getState(), periodServices())} className="btn btn-primary"><Icon name="export" />PDF / Drucken</button>
        </div>
      </div>
      <div className="panel panel-pad">
        <label htmlFor="whatsapp-output" className="label">Text für WhatsApp</label>
        <textarea id="whatsapp-output" rows={12} className="field font-mono text-xs leading-relaxed bg-slate-50" readOnly value={out} />
      </div>
    </section>
  );
}
