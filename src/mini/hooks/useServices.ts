import { useCallback, useRef, useState } from 'react';
import { rpc } from '../lib/rpc';
import { errorText, rpcProblem } from '../lib/errors';
import { useMessage } from '../context';
import type { Dienst, InboxData, MyServicesResult, Session, SwapData, SwapState } from '../types';

/** Lädt "Meine Dienste", den Vertretungs-Posteingang und die Tauschbörse (loadServices, loadInbox, loadSwap). */
export function useServices(session: Session) {
  const showMessage = useMessage();
  // null = noch nicht geladen, 'error' = Laden fehlgeschlagen
  const [dienste, setDienste] = useState<Dienst[] | 'error' | null>(null);
  const [inbox, setInbox] = useState<InboxData | null>(null);
  const [swap, setSwap] = useState<SwapState>({});
  // Nur die jeweils neueste Antwort übernehmen (mehrere Ladevorgänge können sich überholen)
  const seq = useRef({ inbox: 0, swap: 0, services: 0 });

  const loadInbox = useCallback(async () => {
    const n = ++seq.current.inbox;
    const { data } = await rpc<InboxData>('sub_inbox', { p_id: session.id, p_pin: session.pin });
    if (n !== seq.current.inbox) return;
    setInbox(data && data.ok ? data : null);
  }, [session]);

  const loadSwap = useCallback(async () => {
    const n = ++seq.current.swap;
    const { data, error } = await rpc<SwapData>('tb_list', { p_id: session.id, p_pin: session.pin });
    if (n !== seq.current.swap) return;
    if (!data || !data.ok) {
      setSwap({ error: error ? rpcProblem(error) : 'Die Tauschbörse kann ich gerade nicht laden.' });
      return;
    }
    setSwap({ data });
  }, [session]);

  const loadServices = useCallback(async () => {
    const n = ++seq.current.services;
    await Promise.all([loadInbox(), loadSwap()]);
    const { data, error } = await rpc<MyServicesResult>('my_services', { p_id: session.id, p_pin: session.pin });
    if (n !== seq.current.services) return;
    setDienste(error || !data || !data.ok ? 'error' : data.dienste);
  }, [session, loadInbox, loadSwap]);

  const swapCall = useCallback(async (fn: string, args: Record<string, unknown>, okText?: string): Promise<boolean> => {
    showMessage('');
    const { data, error } = await rpc(fn, { p_id: session.id, p_pin: session.pin, ...args });
    if (error || !data || !data.ok) {
      showMessage(error ? rpcProblem(error) : errorText(data && data.error), 'error');
      await loadServices();
      return false;
    }
    if (okText) showMessage(okText, 'ok');
    await loadServices();
    return true;
  }, [session, showMessage, loadServices]);

  return { dienste, inbox, swap, loadServices, loadSwap, swapCall };
}
