import { useState, type FormEvent } from 'react';
import { signIn } from './data';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const msg = await signIn(email.trim(), password);
    setBusy(false);
    if (msg) setError('Anmeldung fehlgeschlagen: ' + msg);
  };

  return (
    <section className="flex flex-1 flex-col md:flex-row">
      <div className="login-art md:w-[44%] px-6 py-6 md:p-14 flex flex-col justify-between md:min-h-screen">
        <div className="relative z-10 flex items-center gap-3">
          <img src="icons/logo-192.png" alt="" width={52} height={52} className="rounded-xl shrink-0" />
          <span className="serif text-xl font-semibold">Ministranten Gurtweil</span>
        </div>
        <svg className="absolute right-[-5rem] top-28 w-[22rem] max-w-none opacity-40 hidden md:block" viewBox="0 0 200 240" fill="none" stroke="rgb(181 138 42)" strokeWidth="1.2" aria-hidden="true">
          <path d="M20 236V100a80 80 0 0 1 160 0v136z" /><path d="M42 236V102a58 58 0 0 1 116 0v134z" /><path d="M64 236V104a36 36 0 0 1 72 0v132z" />
          <path d="M100 140v70M80 168h40" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <div className="relative z-10 hidden md:block">
          <h2 className="serif text-4xl font-semibold leading-tight max-w-sm">Dienstpläne für eure Minis</h2>
          <p className="mt-4 text-slate-300 max-w-sm leading-relaxed">Gottesdienste planen, fair einteilen und Abwesenheiten im Blick behalten.</p>
        </div>
      </div>
      <div className="flex-1 flex items-center justify-center px-5 py-10">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <div>
            <h1 className="text-3xl font-semibold text-slate-900">Anmelden</h1>
            <p className="text-sm text-slate-500 mt-1">Mit deinem Leiter-Konto.</p>
          </div>
          {error && <div role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">{error}</div>}
          <div>
            <label htmlFor="login-email" className="label">E-Mail-Adresse</label>
            <input type="email" id="login-email" autoComplete="username" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label htmlFor="login-password" className="label">Passwort</label>
            <input type="password" id="login-password" autoComplete="current-password" required className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button id="login-submit" type="submit" disabled={busy} className="btn btn-primary btn-block py-2.5">{busy ? 'Anmeldung läuft…' : 'Anmelden'}</button>
        </form>
      </div>
    </section>
  );
}
