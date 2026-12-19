import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from '../lib/supabase';
import { toast } from '../lib/toast';
import { cycleTheme, getThemeMode, LITURGY, subscribeTheme, THEME_LABELS } from '../lib/theme';
import { useApp } from './store';
import { changeOwnPassword, closeModals, handleSession, signOut, switchTab } from './data';
import { Icon, type IconName } from './components/Icon';
import { PrintArea } from './components/print';
import { Login } from './Login';
import { Dashboard } from './tabs/Dashboard';
import { Messdiener } from './tabs/Messdiener';
import { Gottesdienste } from './tabs/Gottesdienste';
import { Einteilung } from './tabs/Einteilung';
import { Anwesenheit } from './tabs/Anwesenheit';
import { Vorlagen } from './tabs/Vorlagen';
import { Export } from './tabs/Export';
import { MessdienerModal } from './modals/MessdienerModal';
import { GottesdienstModal } from './modals/GottesdienstModal';
import { GottesdienstEditModal } from './modals/GottesdienstEditModal';
import { SlipsModal } from './modals/SlipsModal';
import { UserModal } from './modals/UserModal';
import { AbwesenheitModal } from './modals/AbwesenheitModal';
import { StatistikModal } from './modals/StatistikModal';
import type { TabId } from './types';

const NAV: Array<{ tab: TabId; icon: IconName; label: string; short: string }> = [
  { tab: 'dashboard', icon: 'home', label: 'Übersicht', short: 'Start' },
  { tab: 'messdiener', icon: 'users', label: 'Messdiener', short: 'Minis' },
  { tab: 'gottesdienste', icon: 'calendar', label: 'Gottesdienste', short: 'Messen' },
  { tab: 'einteilung', icon: 'checklist', label: 'Einteilung', short: 'Planen' },
  { tab: 'anwesenheit', icon: 'check', label: 'Anwesenheit', short: 'Dabei' },
  { tab: 'vorlagen', icon: 'layout', label: 'Vorlagen', short: 'Vorlagen' },
  { tab: 'export', icon: 'export', label: 'Export', short: 'Export' },
];

const TAB_VIEWS: Record<TabId, () => React.ReactNode> = {
  dashboard: () => <Dashboard />,
  messdiener: () => <Messdiener />,
  gottesdienste: () => <Gottesdienste />,
  einteilung: () => <Einteilung />,
  anwesenheit: () => <Anwesenheit />,
  vorlagen: () => <Vorlagen />,
  export: () => <Export />,
};

/** Dialoge am Handy per Wischen nach unten schließen (am Griff oben im Dialog). */
function useSwipeToClose() {
  useEffect(() => {
    let startY: number | null = null, card: HTMLElement | null = null, dy = 0;
    const start = (e: TouchEvent) => {
      const c = (e.target as Element | null)?.closest<HTMLElement>('.modal-card');
      if (!c || window.innerWidth > 640 || c.scrollTop > 0) return;
      if (e.touches[0].clientY - c.getBoundingClientRect().top > 60) return;
      startY = e.touches[0].clientY; card = c; dy = 0;
    };
    const move = (e: TouchEvent) => {
      if (startY === null || !card) return;
      dy = Math.max(0, e.touches[0].clientY - startY);
      card.style.transition = 'none'; card.style.transform = `translateY(${dy}px)`;
    };
    const end = () => {
      if (startY === null || !card) return;
      card.style.transition = ''; card.style.transform = '';
      if (dy > 110) closeModals();
      startY = null; card = null; dy = 0;
    };
    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchmove', move, { passive: true });
    document.addEventListener('touchend', end);
    return () => {
      document.removeEventListener('touchstart', start);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', end);
    };
  }, []);
}

function Shell() {
  const s = useApp();
  const mode = useSyncExternalStore(subscribeTheme, getThemeMode);
  const modal = s.modal;
  return (
    <div className="flex flex-col lg:flex-row flex-1">
      <aside className="sidebar">
        <div className="flex items-center gap-3 px-2 pb-8">
          <img src="icons/logo-192.png" alt="" width={44} height={44} className="rounded-xl shrink-0" />
          <div className="min-w-0">
            <p className="serif text-[1.1rem] font-semibold text-white leading-tight whitespace-nowrap">Messdiener-Manager</p>
            <p className="flex items-center gap-2 text-xs text-slate-400 mt-1"><span className="season-dot" /><span>{LITURGY.label}</span></p>
          </div>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Hauptnavigation">
          {NAV.map((n) => (
            <button key={n.tab} data-tab={n.tab} className="nav-item" aria-current={s.tab === n.tab ? 'page' : 'false'} onClick={() => switchTab(n.tab)}><Icon name={n.icon} />{n.label}</button>
          ))}
        </nav>
        <div className="mt-auto pt-6 border-t border-white/10">
          <p className="px-2 text-xs text-slate-400 truncate">{s.email}</p>
          <p className="px-2 text-xs text-slate-500 mb-2">{s.role === 'admin' ? 'Admin' : 'Leiter'}</p>
          <button className="nav-item" onClick={changeOwnPassword}><Icon name="key" />Passwort ändern</button>
          <button className="nav-item" onClick={() => cycleTheme()}><Icon name="contrast" /><span>{'Darstellung: ' + THEME_LABELS[mode]}</span></button>
          <button className="nav-item" onClick={signOut}><Icon name="logout" />Abmelden</button>
        </div>
      </aside>

      <header className="mobile-top">
        <div className="flex items-center gap-2.5">
          <img src="icons/logo-192.png" alt="" width={32} height={32} className="rounded-lg shrink-0" />
          <span className="serif text-lg font-semibold">Messdiener-Manager</span>
        </div>
        <div className="flex items-center">
          <button onClick={() => { const m = cycleTheme(); toast('Darstellung: ' + THEME_LABELS[m]); }} className="p-2 text-slate-300 hover:text-white" aria-label="Darstellung wechseln"><Icon name="contrast" /></button>
          <button onClick={signOut} className="p-2 -mr-2 text-slate-300 hover:text-white" aria-label="Abmelden"><Icon name="logout" /></button>
        </div>
      </header>

      {s.offlineAt && (
        <div className="offline-note">
          Keine Verbindung. Stand von {new Date(s.offlineAt).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} Uhr.
        </div>
      )}

      <main className="flex-1 min-w-0">
        <div className="max-w-6xl mx-auto px-3 sm:px-8 py-5 sm:py-6 lg:py-10 pb-28 lg:pb-12">
          <div key={s.tabNonce}>{TAB_VIEWS[s.tab]()}</div>
        </div>
      </main>

      <nav className="mobile-nav" aria-label="Hauptnavigation">
        {NAV.map((n) => (
          <button key={n.tab} data-tab={n.tab} aria-current={s.tab === n.tab ? 'page' : 'false'} onClick={() => switchTab(n.tab)}><Icon name={n.icon} />{n.short}</button>
        ))}
      </nav>

      {modal?.type === 'messdiener' && <MessdienerModal key={modal.seq} id={modal.id} />}
      <GottesdienstModal />
      {modal?.type === 'edit' && <GottesdienstEditModal key={modal.seq} id={modal.id} />}
      {modal?.type === 'slips' && <SlipsModal key={modal.seq} />}
      {modal?.type === 'user' && <UserModal key={modal.seq} />}
      {modal?.type === 'abwesenheit' && <AbwesenheitModal key={modal.seq} personId={modal.personId} />}
      {modal?.type === 'statistik' && <StatistikModal key={modal.seq} kind={modal.kind} />}
    </div>
  );
}

export function App() {
  const { signedIn } = useApp();
  useSwipeToClose();
  // Auth-Überwachung (Anmeldung/Abmeldung/Token-Erneuerung)
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => handleSession(session));
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <>
      {signedIn ? <Shell /> : <Login />}
      <PrintArea />
    </>
  );
}
