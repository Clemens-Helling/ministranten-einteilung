import { PUSH_FUNCTION, VAPID_PUBLIC_KEY, sb } from './client';
import { rpc } from './rpc';
import type { Session } from '../types';

/** Push geht nur mit gesetztem VAPID-Schlüssel (leer = keine Push-Nachrichten, wie im Original). */
export const pushSupported = (): boolean =>
  !!VAPID_PUBLIC_KEY && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export const iosDevice = (): boolean =>
  /iPad|iPhone|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const iosBrowser = (): boolean =>
  iosDevice()
  && !(navigator as Navigator & { standalone?: boolean }).standalone
  && !window.matchMedia('(display-mode: standalone)').matches;

export function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** false = das Abo gehört noch zu einem früheren Schlüssel und kann nichts mehr empfangen. */
export function subMatchesKey(sub: PushSubscription): boolean {
  const used = sub.options?.applicationServerKey;
  if (!used) return true;
  const a = new Uint8Array(used), b = keyBytes(VAPID_PUBLIC_KEY);
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

export const pushRegistration = (): Promise<ServiceWorkerRegistration> => navigator.serviceWorker.ready;

export async function savePushSub(session: Session, sub: PushSubscription): Promise<void> {
  const j = sub.toJSON();
  const { data, error } = await rpc<{ ok: boolean; error?: string }>(
    'push_save',
    { p_id: session.id, p_pin: session.pin, p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth },
  );
  if (error || !data?.ok) throw new Error(data?.error || error?.message || 'Push-Abo konnte nicht gespeichert werden.');
}

export async function removePushSub(session: Session, endpoint: string): Promise<void> {
  const { data, error } = await rpc<{ ok: boolean; error?: string }>(
    'push_remove',
    { p_id: session.id, p_pin: session.pin, p_endpoint: endpoint },
  );
  if (error || !data?.ok) throw new Error(data?.error || error?.message || 'Push-Abo konnte nicht entfernt werden.');
}

/** Server verschickt die Nachrichten; schlägt das fehl, sieht man die Anfrage trotzdem in der App. */
export async function pushNotify(session: Session, gid: unknown): Promise<void> {
  try {
    const { error } = await sb.functions.invoke(PUSH_FUNCTION, { body: { id: session.id, pin: session.pin, gid } });
    if (error) console.warn('Sofortversand fehlgeschlagen; die Hintergrund-Wiederholung bleibt aktiv.', error);
  } catch (error) {
    console.warn('Sofortversand fehlgeschlagen; die Hintergrund-Wiederholung bleibt aktiv.', error);
  }
}

/** Test-Nachricht vom Server an genau dieses Gerät. */
export async function sendTestPush(session: Session, endpoint: string): Promise<'ok' | 'abo' | 'fehler'> {
  const { data, error } = await sb.functions.invoke<{ ok: boolean; grund?: string }>(
    PUSH_FUNCTION, { body: { action: 'test', id: session.id, pin: session.pin, endpoint } },
  );
  if (error || !data) return 'fehler';
  return data.ok ? 'ok' : data.grund === 'abo' ? 'abo' : 'fehler';
}

/** Den Anbieter über meinen Tausch-Vorschlag benachrichtigen (best effort). */
export async function pushProposal(session: Session): Promise<void> {
  try {
    const { error } = await sb.functions.invoke(PUSH_FUNCTION, { body: { action: 'vorschlag', id: session.id, pin: session.pin } });
    if (error) console.warn('Benachrichtigung zum Vorschlag fehlgeschlagen.', error);
  } catch (error) {
    console.warn('Benachrichtigung zum Vorschlag fehlgeschlagen.', error);
  }
}
