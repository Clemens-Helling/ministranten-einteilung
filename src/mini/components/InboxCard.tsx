import { useState } from 'react';
import { rpc } from '../lib/rpc';
import { errorText } from '../lib/errors';
import { plain, whenText } from '../lib/format';
import { pushNotify } from '../lib/push';
import { useMessage, useMini } from '../context';
import type { InboxData, InboxEingang } from '../types';

function Anfrage({ r }: { r: InboxEingang }) {
  const { session, reload } = useMini();
  const showMessage = useMessage();
  const [busy, setBusy] = useState(false);

  async function answer(accept: boolean) {
    showMessage('');
    setBusy(true);
    const { data, error } = await rpc('sub_answer', { p_id: session.id, p_pin: session.pin, p_req: r.id, p_accept: accept });
    if (error || !data || !data.ok) {
      setBusy(false);
      showMessage(errorText(data && data.error), 'error');
      void reload();
      return;
    }
    showMessage(accept ? 'Danke! Du übernimmst den Dienst.' : 'Okay, die Anfrage ist abgelehnt.', 'ok');
    await reload();
    // Push-Nachricht an den Anfragenden
    if (r.gottesdienst_id) void pushNotify(session, r.gottesdienst_id);
  }

  return (
    <li className="py-3 space-y-2">
      <p className="text-sm font-semibold text-slate-900">{`${r.von} sucht eine Vertretung`}</p>
      <p className="text-sm text-slate-600">{`${whenText(r)} · ${plain(r.titel)}`}</p>
      <div className="flex gap-2">
        <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => void answer(true)}>Übernehmen</button>
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void answer(false)}>Kann nicht</button>
      </div>
    </li>
  );
}

/** Vertretungsanfragen an mich plus Hinweise auf angenommene eigene Anfragen. */
export function InboxCard({ inbox }: { inbox: InboxData | null }) {
  const eingang = inbox?.eingang || [];
  const angenommen = (inbox?.ausgang || []).filter((a) => a.status === 'angenommen');
  if (!eingang.length && !angenommen.length) return <div id="anfragen" className="hidden" />;
  return (
    <div id="anfragen" className="panel panel-pad space-y-3">
      <h2 className="panel-title">Vertretung</h2>
      <ul id="anfragen-list" className="divide-y divide-slate-100">
        {eingang.map((r) => <Anfrage key={String(r.id)} r={r} />)}
        {angenommen.map((a, i) => (
          <li key={`a${i}`} className="py-3">
            <p className="badge badge-ok inline-flex">{`${a.an} übernimmt deinen Dienst`}</p>
            <p className="hint mt-1">{`${whenText(a)} · ${plain(a.titel)}`}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
