import { useCallback, useEffect, useState } from 'react';
import { CALENDAR_FUNCTION, SUPABASE_URL } from '../lib/client';
import { rpc } from '../lib/rpc';
import { useMessage, useMini } from '../context';
import type { CalendarLink } from '../types';

/** Kalender-Abo (Edge Function rapid-task) mit "Link kopieren" und "Neuen Link erzeugen". */
export function CalendarCard() {
  const { session } = useMini();
  const showMessage = useMessage();
  const [calUrl, setCalUrl] = useState<string | null>(null); // null = Karte verborgen

  const load = useCallback(async (reset: boolean) => {
    const { data, error } = await rpc<CalendarLink>(reset ? 'calendar_link_reset' : 'calendar_link', { p_id: session.id, p_pin: session.pin });
    if (error || !data || !data.ok) { setCalUrl(null); return; }
    setCalUrl(`${SUPABASE_URL}/functions/v1/${CALENDAR_FUNCTION}?token=${data.token}`);
  }, [session]);

  useEffect(() => { void load(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (calUrl === null) return <div id="cal-card" className="hidden" />;

  async function copy() {
    try { await navigator.clipboard.writeText(calUrl!); showMessage('Link kopiert.', 'ok'); }
    catch { prompt('Link zum Kopieren:', calUrl!); }
  }
  async function reset() {
    if (!confirm('Der bisherige Link funktioniert danach nicht mehr. Neuen Link erzeugen?')) return;
    await load(true);
    showMessage('Neuer Link erzeugt. Bitte das Abo im Kalender neu hinzufügen.', 'ok');
  }

  return (
    <div id="cal-card" className="panel panel-pad">
      <h2 className="panel-title mb-1">Meine Dienste im Kalender</h2>
      <p className="hint mb-3">Deine Einteilungen erscheinen automatisch in deinem Handykalender und aktualisieren sich von selbst.</p>
      <div className="flex flex-wrap gap-2">
        <a id="cal-subscribe" className="btn btn-primary" href={calUrl.replace(/^https:/, 'webcal:')}>Kalender abonnieren</a>
        <button type="button" className="btn btn-secondary" onClick={() => void copy()}>Link kopieren</button>
      </div>
      <p className="hint mt-3">Öffnet sich nichts? Kopiere den Link und füge ihn im Kalender unter „Kalender per URL hinzufügen“ (Google) bzw. „Kalenderabo hinzufügen“ (iPhone) ein. Der Link gehört nur dir, gib ihn nicht weiter.</p>
      <button type="button" className="btn btn-quiet btn-sm mt-2" onClick={() => void reset()}>Neuen Link erzeugen</button>
    </div>
  );
}
