import { useEffect, useState } from 'react';
import { toast } from '../../lib/toast';
import { getState, useApp } from '../store';
import { Icon } from '../components/Icon';
import { whatsAppText } from '../logic/export';
import { sortGottesdiensteByDate } from '../logic/dates';

type PdfModule = typeof import('../logic/pdf');

export function Export() {
  const s = useApp();
  // Eigener Zeitraum für den Export, vorbelegt mit dem aus "Einteilung"; leer = keine Grenze
  const [start, setStart] = useState(() => getState().scheduleStart);
  const [end, setEnd] = useState(() => getState().scheduleEnd);
  const items = sortGottesdiensteByDate(s.gottesdienste.filter((g) => (!start || g.date >= start) && (!end || g.date <= end)));
  const out = whatsAppText(s, s.templates, items);
  // Vorab laden: das Teilen-Menü öffnet sich nur direkt nach dem Antippen
  const [pdf, setPdf] = useState<PdfModule | null>(null);
  useEffect(() => { import('../logic/pdf').then(setPdf).catch(() => toast('Der PDF-Export konnte nicht geladen werden. Bitte die Seite neu laden.')); }, []);

  async function savePdf() {
    try { await pdf!.saveFile(pdf!.buildSchedulePdf(s, s.templates, items), pdf!.scheduleFileName(items, start, end)); }
    catch (e) { toast('PDF konnte nicht erstellt werden: ' + (e as Error).message); }
  }
  return (
    <section className="space-y-6">
      <div className="page-head">
        <div>
          <h2 className="page-title">Export</h2>
          <p className="page-sub">Der Dienstplan für den gewählten Zeitraum, als Text für WhatsApp oder als PDF-Tabelle.</p>
        </div>
        <button onClick={() => void savePdf()} disabled={!pdf || items.length === 0} className="btn btn-primary"><Icon name="export" />PDF speichern</button>
      </div>
      <div className="panel panel-pad space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="export-start" className="label">Plan von</label>
            <input type="date" id="export-start" className="field" value={start} onChange={(e) => setStart(e.target.value)} />
          </div>
          <div>
            <label htmlFor="export-end" className="label">Plan bis</label>
            <input type="date" id="export-end" className="field" value={end} onChange={(e) => setEnd(e.target.value)} />
          </div>
        </div>
        <p className="hint">{items.length === 0 ? 'In diesem Zeitraum gibt es keine Gottesdienste.' : `${items.length} ${items.length === 1 ? 'Gottesdienst' : 'Gottesdienste'} im Plan`}</p>
        <div>
          <label htmlFor="whatsapp-output" className="label">Text für WhatsApp</label>
          <textarea id="whatsapp-output" rows={12} className="field font-mono text-xs leading-relaxed bg-slate-50" readOnly value={out} />
        </div>
      </div>
    </section>
  );
}
