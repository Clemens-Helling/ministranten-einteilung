import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, CalendarDays, CalendarX2, Settings } from 'lucide-react';
import { flushSync } from 'react-dom';
import { AbsenceView } from './components/AbsenceView';
import { CalendarCard } from './components/CalendarCard';
import { CheckinCard } from './components/CheckinCard';
import { InboxCard } from './components/InboxCard';
import { PinCard } from './components/PinCard';
import { PushCard } from './components/PushCard';
import { ServicesList } from './components/ServicesList';
import { SignupCard } from './components/SignupCard';
import { SwapView, pendingCount } from './components/SwapView';
import { MiniContext } from './context';
import type { MiniApi } from './context';
import { scrollBehavior } from '../lib/motion';
import { useServices } from './hooks/useServices';
import { hasLeaderSession } from './lib/leader';
import type { Absence, MiniView, Session, SignupInfo } from './types';

const VIEWS: { id: MiniView; label: string; short: string }[] = [
  { id: 'services', label: 'Meine Dienste', short: 'Dienste' },
  { id: 'swap', label: 'Tauschbörse', short: 'Tausch' },
  { id: 'absence', label: 'Abwesenheit', short: 'Abwesenheit' },
  { id: 'settings', label: 'Einstellungen', short: 'Einstellungen' },
];

function MiniNavIcon({ id }: { id: MiniView }) {
  if (id === 'services') return <CalendarDays size={20} strokeWidth={1.8} aria-hidden="true" />;
  if (id === 'swap') return <ArrowLeftRight size={20} strokeWidth={1.8} aria-hidden="true" />;
  if (id === 'absence') return <CalendarX2 size={20} strokeWidth={1.8} aria-hidden="true" />;
  return <Settings size={20} strokeWidth={1.8} aria-hidden="true" />;
}

interface Props {
  session: Session;
  initialAbsences: Absence[];
  pinChanged: boolean; // false = noch die PIN vom Zettel
  signupInfo: SignupInfo | null;
  onPinChanged: (pin: string) => void;
  onLogout: () => void;
}

/** Alles, was nur für angemeldete Personen sichtbar ist. Beim Abmelden wird die Komponente verworfen (= leaveApp). */
export function LoggedIn({ session, initialAbsences, pinChanged, signupInfo, onPinChanged, onLogout }: Props) {
  const { dienste, inbox, swap, loadServices, loadSwap, swapCall } = useServices(session);
  const [view, setView] = useState<MiniView>('services');
  const [absences, setAbsences] = useState<Absence[]>(initialAbsences);
  const [nudge, setNudge] = useState(!pinChanged);
  const pinRef = useRef<HTMLFormElement>(null);
  const [leader] = useState(hasLeaderSession);

  // beim Betreten: Dienste (inkl. Posteingang und Tauschbörse) laden
  useEffect(() => { void loadServices(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Nachricht des Service Workers (type "vertretung") und Rückkehr in den Tab: Dienste neu laden
  useEffect(() => {
    const onMsg = (e: MessageEvent) => { if (e.data && e.data.type === 'vertretung') void loadServices(); };
    const onVis = () => { if (!document.hidden) void loadServices(); };
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', onMsg);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      if ('serviceWorker' in navigator) navigator.serviceWorker.removeEventListener('message', onMsg);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [loadServices]);

  const api = useMemo<MiniApi>(() => ({ session, reload: loadServices, swapCall }), [session, loadServices, swapCall]);
  const pending = pendingCount(swap.data);

  function chooseView(v: MiniView) {
    setView(v);
    if (v === 'swap') void loadSwap();
    window.scrollTo({ top: 0, behavior: scrollBehavior() });
  }

  function nudgeClick() {
    flushSync(() => setView('settings'));
    pinRef.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
  }

  const cls = (v: MiniView, base: string) => base + (view === v ? '' : ' hidden');

  return (
    <MiniContext.Provider value={api}>
      <section id="app" className="mini-shell">
        <header className="mini-mobile-top">
          <div className="mini-mobile-brand"><img src="icons/logo-192.png" alt="" width={32} height={32} /><span>Messdienst</span></div>
          <div className="flex items-center gap-2">
            {leader && <a className="app-switch" href="index.html">Verwaltung</a>}
            <button id="logout-btn" type="button" className="mini-logout" onClick={onLogout} aria-label="Abmelden">Abmelden</button>
          </div>
        </header>

        <aside className="mini-sidebar">
          <div className="mini-sidebar-brand"><img src="icons/logo-192.png" alt="" width={44} height={44} /><div><p className="serif">Messdienst</p><p>Angemeldet als <strong id="who">{session.name}</strong></p></div></div>
          <nav className="mini-desktop-nav" aria-label="Bereiche">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" aria-current={view === v.id ? 'page' : undefined} onClick={() => chooseView(v.id)}>
                <MiniNavIcon id={v.id} /><span>{v.label}</span>
                {v.id === 'swap' && pending > 0 && <span className="mini-nav-badge">{pending}</span>}
              </button>
            ))}
          </nav>
          {leader && <a className="app-switch mt-auto mb-2 justify-center" href="index.html">Zur Verwaltung</a>}
          <button type="button" className="mini-sidebar-logout" onClick={onLogout}>Abmelden</button>
        </aside>

        <main className="mini-main">
          <div className="mini-content">

        <div id="view-services" className={cls('services', 'mini-view space-y-5')}>
          {/* Hinweis, solange noch die PIN vom Zettel gilt */}
          {nudge && (
            <div id="pin-nudge" className="panel panel-pad notice space-y-2">
              <p className="font-semibold text-slate-900">Wähle deine eigene PIN</p>
              <p className="hint">Du nutzt noch die PIN vom Zettel. Mit einer eigenen PIN kann niemand sonst in deinem Namen etwas eintragen. Die Leiter können sie danach nicht mehr sehen.</p>
              <button id="pin-nudge-link" type="button" className="btn btn-primary btn-sm" onClick={nudgeClick}>PIN ändern</button>
            </div>
          )}
          <InboxCard inbox={inbox} />
          <CheckinCard />
          <SignupCard info={signupInfo} />
          <ServicesList dienste={dienste} inbox={inbox} swap={swap} onShowSwap={() => setView('swap')} />
        </div>

        <div id="view-swap" className={cls('swap', 'mini-view space-y-5')}>
          <SwapView swap={swap} />
        </div>

        <div id="view-absence" className={cls('absence', 'mini-view space-y-5')}>
          <AbsenceView absences={absences} setAbsences={setAbsences} />
        </div>

        <div id="view-settings" className={cls('settings', 'mini-view space-y-5')}>
          <PushCard />
          <PinCard ref={pinRef} onChanged={(pin) => { setNudge(false); onPinChanged(pin); }} />
          <CalendarCard />
          {/* Erster Weg in die Verwaltung; danach gibt es oben den Umschalter */}
          {!leader && <p className="text-center"><a className="btn btn-quiet btn-sm" href="index.html">Anmeldung für Leiter</a></p>}
        </div>
          </div>
        </main>

        <nav className="mini-mobile-nav" aria-label="Bereiche">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" aria-current={view === v.id ? 'page' : undefined} onClick={() => chooseView(v.id)}>
              <MiniNavIcon id={v.id} /><span>{v.short}</span>
              {v.id === 'swap' && pending > 0 && <span className="mini-nav-badge">{pending}</span>}
            </button>
          ))}
        </nav>
      </section>
    </MiniContext.Provider>
  );
}
