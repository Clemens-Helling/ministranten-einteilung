import { useEffect, useState } from 'react';
import { rpc } from '../lib/rpc';
import { errorText } from '../lib/errors';
import { timeText } from '../lib/format';
import { checkinKey } from '../lib/url';
import { useMessage, useMini } from '../context';
import type { CheckinDienst, CheckinResult } from '../types';

type State = { fehler: string } | { dienste: CheckinDienst[] } | null;

function Eintrag({ g, onCheckin }: { g: CheckinDienst; onCheckin: (gid: CheckinDienst['id'], setBusy: (b: boolean) => void) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="panel panel-pad space-y-3">
      <div>
        <p className="hint">Ich bin da</p>
        <p className="serif text-xl font-semibold text-slate-900">{g.titel || 'Gottesdienst'}</p>
        <p className="hint">{(g.zeit ? timeText(g.zeit) : '') + (g.eingeteilt ? '' : (g.zeit ? ' · ' : '') + 'Du bist nicht eingeteilt, kannst aber trotzdem einchecken')}</p>
      </div>
      {g.eingetragen ? (
        <p className="badge badge-ok inline-flex">{'Eingecheckt um ' + g.eingetragen + ' Uhr'}</p>
      ) : (
        <button type="button" className="btn btn-primary btn-block" disabled={busy} onClick={() => onCheckin(g.id, setBusy)}>Ich bin da</button>
      )}
    </div>
  );
}

/** Einchecken per QR-Code in der Sakristei (Adresse mit ?k=). Ohne Schlüssel in der Adresse wird nichts angezeigt. */
export function CheckinCard() {
  const { session } = useMini();
  const showMessage = useMessage();
  const [state, setState] = useState<State>(null);

  useEffect(() => {
    if (!checkinKey) return;
    if (!/^[a-f0-9]{64}$/.test(checkinKey)) { setState({ fehler: errorText('badkey') }); return; }
    let alive = true;
    (async () => {
      const { data, error } = await rpc<CheckinResult>('checkin_list', { p_key: checkinKey, p_id: session.id, p_pin: session.pin });
      if (!alive) return;
      if (error || !data) setState({ fehler: errorText() });
      else if (!data.ok) setState({ fehler: errorText(data.error) });
      else setState({ dienste: data.dienste || [] });
    })();
    return () => { alive = false; };
  }, [session.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!checkinKey) return null;

  async function checkin(gid: CheckinDienst['id'], setBusy: (b: boolean) => void) {
    showMessage('');
    setBusy(true);
    const { data, error } = await rpc<CheckinResult>('checkin_set', { p_key: checkinKey, p_id: session.id, p_pin: session.pin, p_gid: gid });
    if (error || !data || !data.ok) { setBusy(false); showMessage(errorText(data && data.error), 'error'); return; }
    setState({ dienste: data.dienste || [] });
    showMessage('Danke, du bist eingecheckt!', 'ok');
  }

  return (
    <div id="checkin-card" className="space-y-3">
      <div id="checkin-list" className="space-y-3">
        {state && 'fehler' in state && <div className="panel panel-pad text-sm msg-bad">{state.fehler}</div>}
        {state && 'dienste' in state && !state.dienste.length && (
          <div className="panel panel-pad text-sm text-slate-600">Gerade ist kein Gottesdienst zum Einchecken offen. Das geht ab 90 Minuten vor Beginn.</div>
        )}
        {state && 'dienste' in state && state.dienste.map((g) => <Eintrag key={String(g.id)} g={g} onCheckin={(gid, sb) => void checkin(gid, sb)} />)}
      </div>
    </div>
  );
}
