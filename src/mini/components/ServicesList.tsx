import { useMemo, useState } from 'react';
import { SubModal } from './SubModal';
import { OfferModal } from './OfferModal';
import { rpc } from '../lib/rpc';
import { errorText } from '../lib/errors';
import { parts, pad2, plain, timeText, weekdaysLong } from '../lib/format';
import { useMessage, useMini } from '../context';
import type { CandidatesResult, Dienst, InboxAusgang, InboxData, SwapMeine, SwapState } from '../types';

const ASKED_TEXT: Record<string, string> = { offen: 'wartet', abgelehnt: 'kann nicht', vergeben: 'nicht mehr nötig' };

interface Props {
  dienste: Dienst[] | 'error' | null;
  inbox: InboxData | null;
  swap: SwapState;
  onShowSwap: () => void;
}

/** "Meine nächsten Dienste" samt Vertretungs-Suche und Tauschbörsen-Angebot. */
export function ServicesList({ dienste, inbox, swap, onShowSwap }: Props) {
  const { session, reload, swapCall } = useMini();
  const showMessage = useMessage();
  const [sub, setSub] = useState<{ target: Dienst; kandidaten: CandidatesResult['kandidaten'] } | null>(null);
  const [offer, setOffer] = useState<Dienst | null>(null);
  const [opening, setOpening] = useState<Dienst['id'] | null>(null);

  // gottesdienst_id -> Anfragen, die ich gestellt habe
  const outgoing = useMemo(() => {
    const m: Record<string, InboxAusgang[]> = {};
    (inbox?.ausgang || []).forEach((a) => { (m[String(a.gottesdienst_id)] ||= []).push(a); });
    return m;
  }, [inbox]);
  // gottesdienst_id -> mein offenes Angebot
  const swapMine = useMemo(() => {
    const m: Record<string, SwapMeine> = {};
    (swap.data?.meine || []).forEach((o) => { m[String(o.gottesdienst_id)] = o; });
    return m;
  }, [swap]);

  async function openSub(g: Dienst) {
    showMessage('');
    setOpening(g.id);
    const { data, error } = await rpc<CandidatesResult>('sub_candidates', { p_id: session.id, p_pin: session.pin, p_gid: g.id });
    setOpening(null);
    if (error || !data || !data.ok) { showMessage(errorText(data && data.error), 'error'); return; }
    setSub({ target: g, kandidaten: data.kandidaten });
  }

  async function cancelSub(gid: Dienst['id']) {
    if (!confirm('Alle offenen Anfragen für diesen Dienst zurückziehen?')) return;
    await rpc('sub_cancel', { p_id: session.id, p_pin: session.pin, p_gid: gid });
    void reload();
  }

  return (
    <div className="panel panel-pad">
      <h2 className="panel-title mb-1">Meine nächsten Dienste</h2>
      <ul id="dienste" className="divide-y divide-slate-100">
        {dienste === null && <li className="py-3 text-sm text-slate-500">Wird geladen …</li>}
        {dienste === 'error' && <li className="py-3 text-sm text-slate-500">Deine Dienste kann ich gerade nicht laden.</li>}
        {Array.isArray(dienste) && !dienste.length && <li className="py-3 text-sm text-slate-500">Aktuell bist du nicht eingeteilt.</li>}
        {Array.isArray(dienste) && dienste.map((g) => {
          const p = parts(g.datum);
          const asked = outgoing[String(g.id)] || [];
          const hasOpen = asked.some((a) => a.status === 'offen');
          const offered = swapMine[String(g.id)];
          return (
            <li key={String(g.id)} className="py-3">
              <p className="text-sm font-semibold text-slate-900">{`${weekdaysLong[p.wd]}, ${pad2(p.d)}.${pad2(p.m)}.${g.zeit ? ' · ' + timeText(g.zeit) : ''}`}</p>
              <p className="text-sm text-slate-600">{plain(g.titel)}</p>
              {g.art && <p className="badge badge-warn inline-flex mt-1">{g.art === 'alle' ? 'Alle' : 'Freiwillige vor'}</p>}
              {g.team && <p className="hint">{'Mit ' + g.team}</p>}
              {asked.length > 0 && (
                <p className="hint mt-1">{'Angefragt: ' + asked.map((a) => `${a.an} (${ASKED_TEXT[a.status] || a.status})`).join(', ')}</p>
              )}
              <div className={g.art ? 'hidden' : 'mt-2 flex flex-wrap gap-2'}>
                <button type="button" className="btn btn-secondary btn-sm" disabled={opening === g.id} onClick={() => void openSub(g)}>
                  {opening === g.id ? 'Lädt …' : hasOpen ? 'Weitere anfragen' : 'Vertretung suchen'}
                </button>
                {offered ? (
                  <>
                    <span className="badge badge-warn">{offered.modus === 'tausch' ? 'Tausch gesucht' : 'In der Tauschbörse'}</span>
                    <button type="button" className="btn btn-quiet btn-sm"
                      onClick={() => void swapCall('tb_withdraw', { p_offer: offered.id }, 'Dein Angebot ist zurückgezogen.')}>Zurückziehen</button>
                  </>
                ) : (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOffer(g)}>Tauschbörse</button>
                )}
                {hasOpen && (
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => void cancelSub(g.id)}>Anfragen zurückziehen</button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {sub && <SubModal target={sub.target} kandidaten={sub.kandidaten} onClose={() => setSub(null)} />}
      {offer && <OfferModal target={offer} onClose={() => setOffer(null)} onDone={onShowSwap} />}
    </div>
  );
}
