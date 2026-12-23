import { useState } from 'react';
import { Modal } from './Modal';
import { dafuerText, slotText, whenText } from '../lib/format';
import { useMini } from '../context';
import { pushProposal } from '../lib/push';
import type { SwapAngebot, SwapData, SwapEigenerVorschlag, SwapMeine, SwapState, SwapVorschlagFuerMich } from '../types';

/** Anzahl offener Tausch-Vorschläge an mich (Zähler im Menü). */
export function pendingCount(d: SwapData | undefined): number {
  return d ? d.meine.reduce((n, o) => n + (o.modus === 'tausch' ? o.vorschlaege.length : 0), 0) : 0;
}

function Vorschlag({ v, o }: { v: SwapVorschlagFuerMich; o: SwapMeine }) {
  const { swapCall } = useMini();
  const [busy, setBusy] = useState(false);
  async function decide(accept: boolean) {
    if (accept && !confirm(`Tauschen? Du übernimmst ${whenText(v)} und gibst ${whenText(o)} an ${v.von} ab.`)) return;
    setBusy(true);
    const ok = await swapCall(
      'tb_decide', { p_vorschlag: v.id, p_accept: accept },
      accept ? `Getauscht! Du bist jetzt am ${whenText(v)} eingeteilt.` : 'Vorschlag abgelehnt.',
    );
    if (!ok) setBusy(false);
  }
  return (
    <div className="rounded-lg border border-slate-200 p-3 space-y-2">
      <p className="text-sm text-slate-800">{`${v.von} bietet dir an:`}</p>
      <p className="text-sm font-semibold text-slate-900">{slotText(v)}</p>
      <div className="flex gap-2">
        <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => void decide(true)}>Tauschen</button>
        <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => void decide(false)}>Ablehnen</button>
      </div>
    </div>
  );
}

function MeinAngebot({ o }: { o: SwapMeine }) {
  const { swapCall } = useMini();
  return (
    <li className="py-3 space-y-2">
      <p className="text-sm font-semibold text-slate-900">{o.modus === 'tausch' ? 'Du suchst einen Tausch' : 'Du gibst diesen Dienst ab'}</p>
      <p className="text-sm text-slate-600">{slotText(o)}</p>
      {o.modus === 'tausch' ? (
        <>
          {!o.vorschlaege.length && <p className="hint">Noch kein Vorschlag. Du siehst es hier und am Zähler im Menü, sobald jemand etwas anbietet.</p>}
          {o.vorschlaege.map((v) => <Vorschlag key={String(v.id)} v={v} o={o} />)}
        </>
      ) : (
        <p className="hint">Der Erste, der kann, übernimmt den Dienst.</p>
      )}
      <button type="button" className="btn btn-quiet btn-sm"
        onClick={() => void swapCall('tb_withdraw', { p_offer: o.id }, 'Dein Angebot ist zurückgezogen.')}>Angebot zurückziehen</button>
    </li>
  );
}

function EigenerVorschlag({ v }: { v: SwapEigenerVorschlag }) {
  const { swapCall } = useMini();
  return (
    <li className="py-3 space-y-1">
      <p className="text-sm text-slate-800">{`Du willst ${slotText(v)} von ${v.von} gegen deinen Dienst am ${dafuerText(v)}.`}</p>
      {v.status === 'offen' ? (
        <>
          <p className="hint">Wartet auf Antwort.</p>
          <button type="button" className="btn btn-quiet btn-sm"
            onClick={() => void swapCall('tb_unpropose', { p_vorschlag: v.id }, 'Vorschlag zurückgezogen.')}>Zurückziehen</button>
        </>
      ) : v.status === 'angenommen' ? (
        <p className="badge badge-ok inline-flex">Getauscht, der Dienst gehört jetzt dir</p>
      ) : (
        <p className="hint">{`${v.von} hat abgelehnt.`}</p>
      )}
    </li>
  );
}

function Angebot({ o, onPick }: { o: SwapAngebot; onPick: (o: SwapAngebot) => void }) {
  const { swapCall } = useMini();
  const [busy, setBusy] = useState(false);
  async function take() {
    if (!confirm(`Möchtest du den Dienst am ${whenText(o)} übernehmen?`)) return;
    setBusy(true);
    const ok = await swapCall('tb_take', { p_offer: o.id }, 'Danke! Der Dienst gehört jetzt dir.');
    if (!ok) setBusy(false);
  }
  return (
    <li className="py-3 space-y-2">
      <p className="text-sm font-semibold text-slate-900">{o.modus === 'tausch' ? `${o.von} sucht einen Tausch` : `${o.von} gibt einen Dienst ab`}</p>
      <p className="text-sm text-slate-600">{slotText(o)}</p>
      {o.modus === 'abgeben' ? (
        <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => void take()}>Übernehmen</button>
      ) : o.optionen.length ? (
        <>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onPick(o)}>
            {o.vorgeschlagen.length ? 'Weiteren Dienst anbieten' : 'Tausch vorschlagen'}
          </button>
          {o.vorgeschlagen.length > 0 && (
            <p className="hint">{`Du hast ${o.vorgeschlagen.length === 1 ? 'einen Vorschlag' : o.vorgeschlagen.length + ' Vorschläge'} gemacht und wartest auf Antwort.`}</p>
          )}
        </>
      ) : (
        <p className="hint">{o.vorgeschlagen.length ? 'Dein Vorschlag wartet auf Antwort.' : 'Du hast keinen Dienst, der dafür passt.'}</p>
      )}
    </li>
  );
}

/** Modal "Tausch vorschlagen": eigenen Dienst auswählen. */
function PickModal({ o, onClose }: { o: SwapAngebot; onClose: () => void }) {
  const { session, swapCall } = useMini();
  return (
    <Modal title="Tausch vorschlagen" subtitle={`Du willst: ${slotText(o)} (${o.von})`} onClose={onClose}>
      <p className="hint">Welchen deiner Dienste bietest du dafür an? Der Tausch gilt erst, wenn der andere zustimmt.</p>
      <ul id="swap-pick-list" className="divide-y divide-slate-100">
        {o.optionen.map((g) => (
          <li key={String(g.gottesdienst_id)} className="py-3 flex items-center justify-between gap-3">
            <span className="text-sm text-slate-800">{slotText(g)}</span>
            <button type="button" className="btn btn-primary btn-sm shrink-0" onClick={async () => {
              onClose();
              const ok = await swapCall('tb_propose', { p_offer: o.id, p_gid: g.gottesdienst_id }, `Vorschlag an ${o.von} geschickt. Sobald er zustimmt, ist der Dienst getauscht.`);
              if (ok) void pushProposal(session);
            }}>Anbieten</button>
          </li>
        ))}
      </ul>
      <div className="flex justify-end">
        <button type="button" className="btn btn-secondary" onClick={onClose}>Abbrechen</button>
      </div>
    </Modal>
  );
}

export function SwapView({ swap }: { swap: SwapState }) {
  const [pick, setPick] = useState<SwapAngebot | null>(null);
  const d = swap.data;
  return (
    <>
      <div className="panel panel-pad space-y-1">
        <h2 className="panel-title">Tauschbörse</h2>
        <p className="hint">Du kannst an einem Termin nicht? Stell deinen Dienst hier ein, entweder zum Abgeben oder zum Tauschen gegen einen anderen Dienst. Eingestellt wird unter „Meine Dienste“. Leiter und Kinder tauschen jeweils untereinander.</p>
      </div>

      {d && d.meine.length > 0 && (
        <div id="swap-mine-card" className="panel panel-pad space-y-3">
          <h2 className="panel-title">Meine Angebote</h2>
          <ul id="swap-mine" className="divide-y divide-slate-100">
            {d.meine.map((o) => <MeinAngebot key={String(o.id)} o={o} />)}
          </ul>
        </div>
      )}

      {d && d.vorschlaege.length > 0 && (
        <div id="swap-out-card" className="panel panel-pad space-y-3">
          <h2 className="panel-title">Meine Tausch-Vorschläge</h2>
          <ul id="swap-out" className="divide-y divide-slate-100">
            {d.vorschlaege.map((v) => <EigenerVorschlag key={String(v.id)} v={v} />)}
          </ul>
        </div>
      )}

      {d && d.erledigt.length > 0 && (
        <div id="swap-done-card" className="panel panel-pad space-y-3">
          <h2 className="panel-title">Zuletzt erledigt</h2>
          <ul id="swap-done" className="divide-y divide-slate-100">
            {d.erledigt.map((e, i) => (
              <li key={i} className="py-3">
                <p className="badge badge-ok inline-flex">{e.modus === 'tausch' ? `Getauscht mit ${e.mit}` : `${e.mit} übernimmt deinen Dienst`}</p>
                <p className="hint mt-1">{slotText(e)}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="panel panel-pad">
        <h2 className="panel-title mb-1">Angebote der anderen</h2>
        <ul id="swap-offers" className="divide-y divide-slate-100">
          {swap.error && <li className="py-3 text-sm text-slate-500">{swap.error}</li>}
          {d && !d.angebote.length && <li className="py-3 text-sm text-slate-500">Gerade gibt es kein Angebot, bei dem du einspringen könntest.</li>}
          {d && d.angebote.map((o) => <Angebot key={String(o.id)} o={o} onPick={setPick} />)}
        </ul>
      </div>
      {pick && <PickModal o={pick} onClose={() => setPick(null)} />}
    </>
  );
}
