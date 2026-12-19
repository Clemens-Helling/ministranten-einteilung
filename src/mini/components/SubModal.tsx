import { useState } from 'react';
import { Modal } from './Modal';
import { rpc } from '../lib/rpc';
import { errorText } from '../lib/errors';
import { plain, whenText } from '../lib/format';
import { pushNotify } from '../lib/push';
import { useMessage, useMini } from '../context';
import type { Dienst, Id, Kandidat, SubRequestResult } from '../types';

/** "Vertretung suchen": Personen auswählen und anfragen. */
export function SubModal({ target, kandidaten, onClose }: { target: Dienst; kandidaten: Kandidat[]; onClose: () => void }) {
  const { session, reload } = useMini();
  const showMessage = useMessage();
  const [pick, setPick] = useState<Set<Id>>(new Set());
  const [busy, setBusy] = useState(false);

  function toggle(id: Id, on: boolean) {
    setPick((prev) => { const s = new Set(prev); if (on) s.add(id); else s.delete(id); return s; });
  }

  async function send() {
    if (!pick.size) { showMessage('Bitte wähle mindestens eine Person aus.', 'error'); return; }
    setBusy(true);
    const { data, error } = await rpc<SubRequestResult>('sub_request', {
      p_id: session.id, p_pin: session.pin, p_gid: target.id, p_an_ids: Array.from(pick),
    });
    setBusy(false);
    onClose();
    if (error || !data || !data.ok) { showMessage(errorText(data && data.error), 'error'); return; }
    showMessage(data.angefragt === 1 ? 'Anfrage verschickt.' : `${data.angefragt} Anfragen verschickt.`, 'ok');
    await reload();
    void pushNotify(session, target.id);
  }

  return (
    <Modal title="Vertretung suchen" subtitle={`${whenText(target)} · ${plain(target.titel)}`} onClose={onClose}>
      <p className="hint">Wähle aus, wen du fragen möchtest. Alle bekommen sofort eine Nachricht. Wer zuerst zusagt, übernimmt deinen Dienst.</p>
      <ul id="sub-list" className="divide-y divide-slate-100">
        {!kandidaten.length && <li className="py-3 text-sm text-slate-500">Gerade kommt niemand in Frage. Sprich bitte mit einem Leiter.</li>}
        {kandidaten.map((k) => (
          <li key={String(k.id)}>
            <label className="flex items-center gap-3 py-3 cursor-pointer">
              <input
                type="checkbox"
                className="rounded accent-[rgb(var(--a600))]"
                disabled={k.status === 'offen'}
                checked={pick.has(k.id)}
                onChange={(e) => toggle(k.id, e.target.checked)}
              />
              <span className="text-sm text-slate-800 flex-1">{k.name}</span>
              {k.status === 'offen' ? <span className="hint">schon angefragt</span>
                : k.status === 'abgelehnt' ? <span className="hint">hat abgesagt</span>
                : !k.passt ? <span className="hint">sonst nicht an diesem Tag</span> : null}
            </label>
          </li>
        ))}
      </ul>
      <div className="flex gap-2 justify-end">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Abbrechen</button>
        <button type="button" className="btn btn-primary" disabled={busy || !kandidaten.length} onClick={() => void send()}>Anfragen</button>
      </div>
    </Modal>
  );
}
