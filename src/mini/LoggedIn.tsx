import { useEffect, useMemo, useRef, useState } from 'react';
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
import { useServices } from './hooks/useServices';
import type { Absence, MiniView, Session, SignupInfo } from './types';

const VIEWS: { id: MiniView; label: string }[] = [
  { id: 'services', label: 'Meine Dienste' },
  { id: 'swap', label: 'Tauschbörse' },
  { id: 'absence', label: 'Abwesenheit' },
  { id: 'settings', label: 'Einstellungen' },
];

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
  const [menuOpen, setMenuOpen] = useState(false);
  const [absences, setAbsences] = useState<Absence[]>(initialAbsences);
  const [nudge, setNudge] = useState(!pinChanged);
  const wrapRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const pinRef = useRef<HTMLFormElement>(null);

  // beim Betreten: Dienste (inkl. Posteingang und Tauschbörse) laden
  useEffect(() => { void loadServices(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Menü: Klick daneben und Escape schließen es
  useEffect(() => {
    const onClick = (e: MouseEvent) => { if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setMenuOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menuOpen) { setMenuOpen(false); toggleRef.current?.focus(); }
    };
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey); };
  }, [menuOpen]);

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
    setMenuOpen(false);
    if (v === 'swap') void loadSwap();
  }

  function nudgeClick() {
    flushSync(() => setView('settings'));
    pinRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const cls = (v: MiniView, base: string) => base + (view === v ? '' : ' hidden');

  return (
    <MiniContext.Provider value={api}>
      <section id="app" className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-sm text-slate-600">Angemeldet als <strong id="who" className="text-slate-900">{session.name}</strong></p>
          <div className="flex flex-none items-center gap-2">
            <div id="mini-menu-wrap" className="relative" ref={wrapRef}>
              <button id="menu-toggle" ref={toggleRef} type="button" className="btn btn-secondary btn-sm"
                aria-label={menuOpen ? 'Menü schließen' : 'Menü öffnen'} aria-controls="mini-menu" aria-expanded={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
                <span>Menü</span>
              </button>
              <nav id="mini-menu" className={'panel panel-pad absolute right-0 top-full z-30 mt-2 w-56 space-y-2 shadow-lg' + (menuOpen ? '' : ' hidden')} aria-label="Bereiche">
                {VIEWS.map((v) => (
                  <button key={v.id} type="button" className={`btn ${view === v.id ? 'btn-primary' : 'btn-secondary'} btn-block justify-start`}
                    aria-current={view === v.id ? 'page' : undefined} onClick={() => chooseView(v.id)}>
                    {v.label}
                    {v.id === 'swap' && <span id="swap-badge" className={'badge badge-warn ml-auto' + (pending ? '' : ' hidden')}>{pending ? String(pending) : ''}</span>}
                  </button>
                ))}
              </nav>
            </div>
            <button id="logout-btn" type="button" className="text-sm text-slate-500 hover:text-slate-800 underline" onClick={onLogout}>Abmelden</button>
          </div>
        </div>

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
        </div>
      </section>
    </MiniContext.Provider>
  );
}
