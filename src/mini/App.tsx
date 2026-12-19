import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { LoginForm } from './components/LoginForm';
import type { NamesState } from './components/LoginForm';
import { LoggedIn } from './LoggedIn';
import { Message } from './components/Message';
import type { Msg } from './components/Message';
import { MessageContext } from './context';
import type { ShowMessage } from './context';
import { errorText } from './lib/errors';
import { KEY_ID, KEY_PIN, forget, recall, store } from './lib/storage';
import { rpc } from './lib/rpc';
import { presetName, signupToken } from './lib/url';
import type { AbsenceGetResult, MessageKind, Person, Session, SignupInfo } from './types';

interface Entry { session: Session; result: AbsenceGetResult }

export function App() {
  const [msg, setMsg] = useState<Msg | null>(null);
  const [names, setNames] = useState<NamesState>({ status: 'loading' });
  const [signupInfo, setSignupInfo] = useState<SignupInfo | null>(null);
  const [sub, setSub] = useState('Deine Dienste, Abwesenheiten und Anwesenheit an einem Ort.');
  const [selected, setSelected] = useState('');
  const [pin, setPin] = useState('');
  const [remember, setRemember] = useState(true);
  const [loggingIn, setLoggingIn] = useState(false);
  const [entry, setEntry] = useState<Entry | null>(null);
  const started = useRef(false);

  const showMessage = useCallback<ShowMessage>((text: string, kind: MessageKind = 'error') => {
    setMsg(text ? { text, kind, n: Math.random() } : null);
  }, []);

  /** auto = gespeicherte Zugangsdaten beim Öffnen der Seite */
  const login = useCallback(async (id: string, pinValue: string, rem: boolean, auto: boolean, list: Person[]): Promise<boolean> => {
    setLoggingIn(true);
    const { data, error } = await rpc<AbsenceGetResult>('absence_get', { p_id: id, p_pin: pinValue });
    setLoggingIn(false);
    if (error || !data) { showMessage(errorText(), 'error'); return false; }
    if (!data.ok) {
      if (['wrong', 'locked', 'nopin'].includes(data.error || '')) { forget(KEY_PIN); setPin(''); }
      showMessage(auto && data.error === 'wrong' ? 'Deine gespeicherte PIN stimmt nicht mehr. Bitte gib sie neu ein.' : errorText(data.error), 'error');
      return false;
    }
    if (rem) { store(KEY_ID, id); store(KEY_PIN, pinValue); } else { store(KEY_ID, id); forget(KEY_PIN); }
    const person = list.find((p) => String(p.id) === id);
    setEntry({ session: { id, pin: pinValue, name: person ? person.name : '' }, result: data });
    return true;
  }, [showMessage]);

  // Start: Namen und Anmelde-Info laden, dann ggf. automatisch anmelden
  useEffect(() => {
    if (started.current) return; // keine doppelten Anmeldeversuche (Sperre nach Fehlversuchen)
    started.current = true;
    (async () => {
      const loadNames = async (): Promise<{ list: Person[]; value: string }> => {
        const { data, error } = await rpc<Person[]>('absence_names');
        if (error || !Array.isArray(data)) {
          setNames({ status: 'error' });
          showMessage('Die Seite ist noch nicht eingerichtet. Bitte sag einem Leiter Bescheid.', 'error');
          return { list: [], value: '' };
        }
        setNames({ status: 'ready', list: data });
        // ?m=<id> kommt vom QR-Code auf dem Zettel und wählt den Namen vor
        const wanted = presetName || recall(KEY_ID);
        const value = wanted && data.some((p) => String(p.id) === wanted) ? wanted : '';
        setSelected(value);
        return { list: data, value };
      };
      const loadSignupInfo = async () => {
        if (!signupToken) return;
        const { data } = await rpc<SignupInfo>('signup_info', { p_token: signupToken });
        if (!data || !data.ok) { showMessage(errorText(data && data.error), 'error'); return; }
        setSignupInfo(data);
        setSub('Du wurdest zu einem Gottesdienst eingeladen: ' + (data.titel || ''));
      };
      const [n] = await Promise.all([loadNames(), loadSignupInfo()]);
      const id = recall(KEY_ID), savedPin = recall(KEY_PIN);
      if (id && savedPin && /^\d{4}$/.test(savedPin) && n.value === id) await login(id, savedPin, true, true, n.list);
    })();
  }, [login, showMessage]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    showMessage('');
    const p = pin.trim();
    if (!selected) { showMessage('Bitte wähle deinen Namen aus.', 'error'); return; }
    if (!/^\d{4}$/.test(p)) { showMessage('Die PIN besteht aus 4 Ziffern.', 'error'); return; }
    await login(selected, p, remember, false, names.status === 'ready' ? names.list : []);
  }

  function leave() {
    setEntry(null);
    forget(KEY_PIN);
    setPin('');
    showMessage('');
  }

  return (
    <MessageContext.Provider value={showMessage}>
      <main className={entry ? 'mini-app-main' : 'max-w-md mx-auto px-4 py-6 sm:py-8 space-y-5'}>
        {!entry && (
          <header className="text-center">
            <img src="icons/logo-192.png" alt="Ministranten Gurtweil" width={88} height={88} className="mx-auto mb-3 rounded-2xl" />
            <h1 className="serif text-3xl font-semibold text-slate-900">Messdienst</h1>
            <p id="sub" className="text-sm text-slate-500 mt-1">{sub}</p>
          </header>
        )}

        <Message msg={msg} />

        <LoginForm names={names} hidden={!!entry} busy={loggingIn} selected={selected} onSelect={setSelected}
          pin={pin} onPin={setPin} remember={remember} onRemember={setRemember} onSubmit={(e) => void submit(e)} />

        {entry && (
          <LoggedIn
            key={entry.session.id}
            session={entry.session}
            initialAbsences={entry.result.abwesenheiten || []}
            pinChanged={entry.result.pin_geaendert !== false}
            signupInfo={signupInfo}
            onPinChanged={(p) => setEntry((en) => (en ? { ...en, session: { ...en.session, pin: p } } : en))}
            onLogout={leave}
          />
        )}
      </main>
    </MessageContext.Provider>
  );
}
