import { PUSH_FUNCTION, VAPID_PUBLIC_KEY, sb } from './client';
import { rpc } from './rpc';
import type { Session } from '../types';

/** Push geht nur mit gesetztem VAPID-Schlüssel (leer = keine Push-Nachrichten, wie im Original). */
export const pushSupported = (): boolean =>
  !!VAPID_PUBLIC_KEY && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

export const iosBrowser = (): boolean =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) && !(navigator as Navigator & { standalone?: boolean }).standalone;

export function keyBytes(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export const pushRegistration = (): Promise<ServiceWorkerRegistration> => navigator.serviceWorker.ready;

export async function savePushSub(session: Session, sub: PushSubscription): Promise<void> {
  const j = sub.toJSON();
  await rpc('push_save', { p_id: session.id, p_pin: session.pin, p_endpoint: j.endpoint, p_p256dh: j.keys?.p256dh, p_auth: j.keys?.auth });
}

export async function removePushSub(session: Session, endpoint: string): Promise<void> {
  await rpc('push_remove', { p_id: session.id, p_pin: session.pin, p_endpoint: endpoint });
}

/** Server verschickt die Nachrichten; schlägt das fehl, sieht man die Anfrage trotzdem in der App. */
export async function pushNotify(session: Session, gid: unknown): Promise<void> {
  try { await sb.functions.invoke(PUSH_FUNCTION, { body: { id: session.id, pin: session.pin, gid } }); } catch { /* ignorieren */ }
}
