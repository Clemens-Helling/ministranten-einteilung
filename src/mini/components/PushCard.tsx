import { useCallback, useEffect, useState } from 'react';
import { VAPID_PUBLIC_KEY } from '../lib/client';
import { iosBrowser, iosDevice, keyBytes, pushRegistration, pushSupported, removePushSub, savePushSub, sendTestPush, subMatchesKey } from '../lib/push';
import { useMessage, useMini } from '../context';

// subscribed = Gerät ist angemeldet (Knopf "Ausschalten"), unsubscribed = Knopf "Benachrichtigungen aktivieren"
type Mode = 'hidden' | 'ios' | 'iosUnsupported' | 'denied' | 'error' | 'subscribed' | 'unsubscribed';

const TEXTS: Record<Exclude<Mode, 'hidden'>, string> = {
  ios: 'Auf dem iPhone geht das erst ab iOS 16.4: Füge die Seite zum Home-Bildschirm hinzu (Teilen-Symbol, dann „Zum Home-Bildschirm“) und öffne sie von dort.',
  iosUnsupported: 'Web-Push braucht iOS/iPadOS 16.4 oder neuer. Aktualisiere dein Gerät und öffne diese Seite anschließend vom Home-Bildschirm.',
  denied: 'Benachrichtigungen sind in den Browser-Einstellungen blockiert. Erlaube sie dort für diese Seite, wenn du Vertretungsanfragen sofort sehen möchtest.',
  error: 'Der Benachrichtigungsstatus konnte nicht sicher gespeichert werden. Prüfe deine Verbindung und versuche es erneut.',
  subscribed: 'Du bekommst eine Nachricht, wenn jemand eine Vertretung sucht oder auf deine Anfrage antwortet.',
  unsubscribed: 'Lass dir melden, wenn jemand eine Vertretung sucht oder auf deine Anfrage antwortet.',
};

/** Web-Push-Karte. Bei leerem VAPID-Schlüssel (wie im Original) bleibt sie verborgen. */
export function PushCard() {
  const { session } = useMini();
  const showMessage = useMessage();
  const [mode, setMode] = useState<Mode>('hidden');
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);

  const refresh = useCallback(async () => {
    if (iosBrowser()) { setMode('ios'); return; }
    if (!pushSupported()) { setMode(iosDevice() ? 'iosUnsupported' : 'hidden'); return; }
    if (Notification.permission === 'denied') { setMode('denied'); return; }
    try {
      const reg = await pushRegistration();
      let sub = await reg.pushManager.getSubscription();
      if (sub && !subMatchesKey(sub)) { // Schlüssel gewechselt: altes Abo entfernen, neu aktivieren lassen
        await removePushSub(session, sub.endpoint).catch(() => {});
        await sub.unsubscribe();
        sub = null;
      }
      if (sub && Notification.permission === 'granted') {
        await savePushSub(session, sub);
        setMode('subscribed');
      } else setMode('unsubscribed');
    } catch {
      setMode('error');
    }
  }, [session]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function click() {
    setBusy(true);
    showMessage('');
    try {
      const reg = await pushRegistration();
      if (mode === 'subscribed') {
        const sub = await reg.pushManager.getSubscription();
        if (sub) { await removePushSub(session, sub.endpoint); await sub.unsubscribe(); }
      } else {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') throw new Error('denied');
        const sub = (await reg.pushManager.getSubscription())
          || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
        await savePushSub(session, sub);
        showMessage('Benachrichtigungen sind aktiv.', 'ok');
      }
    } catch {
      setMode('error');
      showMessage('Das hat nicht geklappt. Prüfe, ob Benachrichtigungen für diese Seite erlaubt sind.', 'error');
    } finally {
      setBusy(false);
      await refresh();
    }
  }

  async function test() {
    setTesting(true);
    showMessage('');
    try {
      const sub = await (await pushRegistration()).pushManager.getSubscription();
      const result = sub ? await sendTestPush(session, sub.endpoint) : 'abo';
      if (result === 'ok') showMessage('Test verschickt. Die Nachricht sollte gleich erscheinen.', 'ok');
      else if (result === 'abo') showMessage('Dieses Gerät ist nicht mehr angemeldet. Schalte die Benachrichtigungen aus und wieder ein.', 'error');
      else showMessage('Der Test konnte nicht verschickt werden. Bitte sag einem Leiter Bescheid.', 'error');
    } catch {
      showMessage('Der Test konnte nicht verschickt werden. Prüfe deine Verbindung.', 'error');
    } finally {
      setTesting(false);
    }
  }

  if (mode === 'hidden') return <div id="push-card" className="hidden" />;
  return (
    <div id="push-card" className="panel panel-pad space-y-2">
      <h2 className="panel-title">Benachrichtigungen</h2>
      <p className="hint">{TEXTS[mode]}</p>
      {mode === 'subscribed' && (
        <button type="button" className="btn btn-primary btn-block" disabled={testing || busy} onClick={() => void test()}>
          {testing ? 'Wird gesendet …' : 'Test-Benachrichtigung senden'}
        </button>
      )}
      {(mode === 'subscribed' || mode === 'unsubscribed' || mode === 'error') && (
        <button type="button" className="btn btn-secondary btn-block" disabled={busy} onClick={() => void click()}>
          {mode === 'subscribed' ? 'Ausschalten' : mode === 'error' ? 'Erneut versuchen' : 'Benachrichtigungen aktivieren'}
        </button>
      )}
    </div>
  );
}
