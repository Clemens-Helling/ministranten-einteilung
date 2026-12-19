import { forwardRef, useState } from 'react';
import type { FormEvent } from 'react';
import { rpc } from '../lib/rpc';
import { errorText } from '../lib/errors';
import { KEY_PIN, recall, store } from '../lib/storage';
import { useMessage, useMini } from '../context';

/** "Meine PIN ändern". onChanged bekommt die neue PIN (Sitzung und Hinweis werden oben aktualisiert). */
export const PinCard = forwardRef<HTMLFormElement, { onChanged: (pin: string) => void }>(function PinCard({ onChanged }, ref) {
  const { session } = useMini();
  const showMessage = useMessage();
  const [neu, setNeu] = useState('');
  const [neu2, setNeu2] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    showMessage('');
    const a = neu.trim(), b = neu2.trim();
    if (!/^\d{4}$/.test(a)) { showMessage(errorText('format'), 'error'); return; }
    if (a !== b) { showMessage(errorText('mismatch'), 'error'); return; }
    setBusy(true);
    const { data, error } = await rpc('pin_change', { p_id: session.id, p_pin: session.pin, p_neu: a });
    setBusy(false);
    if (error || !data) { showMessage(errorText(), 'error'); return; }
    if (!data.ok) { showMessage(errorText(data.error), 'error'); return; }
    if (recall(KEY_PIN)) store(KEY_PIN, a); // gemerkte PIN aktualisieren
    onChanged(a);
    setNeu(''); setNeu2('');
    showMessage('Deine PIN ist geändert. Ab jetzt gilt die neue PIN.', 'ok');
  }

  return (
    <form id="pin-card" ref={ref} className="panel panel-pad space-y-4" onSubmit={(e) => void submit(e)}>
      <div>
        <h2 className="panel-title">Meine PIN ändern</h2>
        <p className="hint mt-1">Die neue PIN besteht aus 4 Ziffern. Die Leiter sehen sie nicht. Vergisst du sie, setzen die Leiter sie zurück.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="pin-new" className="label">Neue PIN</label>
          <input id="pin-new" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="new-password" required
            className="field tracking-widest" value={neu} onChange={(e) => setNeu(e.target.value)} />
        </div>
        <div>
          <label htmlFor="pin-new2" className="label">Wiederholen</label>
          <input id="pin-new2" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="new-password" required
            className="field tracking-widest" value={neu2} onChange={(e) => setNeu2(e.target.value)} />
        </div>
      </div>
      <button id="pin-btn" type="submit" className="btn btn-secondary btn-block" disabled={busy}>PIN ändern</button>
    </form>
  );
});
