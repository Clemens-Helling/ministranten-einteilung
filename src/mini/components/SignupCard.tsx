import { useEffect, useState } from 'react';
import { rpc } from '../lib/rpc';
import { errorText } from '../lib/errors';
import { pad2, parts, timeText, weekdaysLong } from '../lib/format';
import { signupToken } from '../lib/url';
import { useMessage, useMini } from '../context';
import type { SignupGet, SignupInfo } from '../types';

/** Anmeldung für einen bestimmten Gottesdienst (Link mit ?t=). */
export function SignupCard({ info }: { info: SignupInfo | null }) {
  const { session } = useMini();
  const showMessage = useMessage();
  const [joined, setJoined] = useState<boolean | null>(null); // null = Karte noch verborgen
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!signupToken || !info) return;
    if (info.closed) { showMessage(errorText('closed'), 'error'); return; }
    let alive = true;
    (async () => {
      const { data } = await rpc<SignupGet>('signup_get', { p_token: signupToken, p_id: session.id, p_pin: session.pin });
      if (!alive) return;
      if (!data || !data.ok) { showMessage(errorText(data && data.error), 'error'); return; }
      setJoined(data.angemeldet);
    })();
    return () => { alive = false; };
  }, [info, session.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function setJoin(join: boolean) {
    showMessage('');
    setBusy(true);
    const { data, error } = await rpc<SignupGet>('signup_set', { p_token: signupToken, p_id: session.id, p_pin: session.pin, p_join: join });
    setBusy(false);
    if (error || !data || !data.ok) { showMessage(errorText(data && data.error), 'error'); return; }
    setJoined(data.angemeldet);
    showMessage(join ? 'Danke, du bist eingetragen!' : 'Du bist wieder ausgetragen.', 'ok');
  }

  if (!signupToken || !info || joined === null) return null;
  const p = parts(info.datum);
  return (
    <div id="signup-card" className="panel panel-pad space-y-3">
      <div>
        <p className="hint">Wer hat Zeit?</p>
        <p className="serif text-xl font-semibold text-slate-900">{info.titel || 'Gottesdienst'}</p>
        <p className="hint">{`${weekdaysLong[p.wd]}, ${pad2(p.d)}.${pad2(p.m)}.${p.y}${info.zeit ? ', ' + timeText(info.zeit) : ''}`}</p>
      </div>
      {joined ? (
        <div className="space-y-3">
          <p className="badge badge-ok inline-flex">Du bist eingetragen</p>
          <button type="button" className="btn btn-secondary btn-block" disabled={busy} onClick={() => void setJoin(false)}>Doch nicht, wieder austragen</button>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">Wenn du Zeit hast, trag dich hier ein. Das ist noch keine feste Einteilung.</p>
          <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={() => void setJoin(true)}>Ich habe Zeit</button>
        </div>
      )}
    </div>
  );
}
