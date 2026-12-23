import type { FormEvent } from 'react';
import type { Person } from '../types';

export type NamesState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; list: Person[] };

interface Props {
  names: NamesState;
  hidden: boolean;
  busy: boolean;
  selected: string;
  onSelect: (id: string) => void;
  pin: string;
  onPin: (pin: string) => void;
  remember: boolean;
  onRemember: (v: boolean) => void;
  onSubmit: (e: FormEvent) => void;
}

/** PIN-Anmeldung (Namensliste, PIN, "Auf diesem Gerät merken"). */
export function LoginForm(p: Props) {
  const { names } = p;
  return (
    <form id="login-form" className={'panel panel-pad space-y-4' + (p.hidden ? ' hidden' : '')} onSubmit={p.onSubmit}>
      <div>
        <label htmlFor="name-select" className="label">Wer bist du?</label>
        <select id="name-select" required className="field" value={p.selected} onChange={(e) => p.onSelect(e.target.value)}>
          {names.status === 'loading' && <option value="">Wird geladen …</option>}
          {names.status === 'error' && <option value="">Nicht verfügbar</option>}
          {names.status === 'ready' && !names.list.length && <option value="">Noch niemand freigeschaltet</option>}
          {names.status === 'ready' && names.list.length > 0 && <option value="">Bitte wählen …</option>}
          {names.status === 'ready' && names.list.map((n) => <option key={String(n.id)} value={String(n.id)}>{n.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="pin-input" className="label">Deine PIN</label>
        <input id="pin-input" type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" required
          placeholder="4 Ziffern" className="field tracking-widest" value={p.pin} onChange={(e) => p.onPin(e.target.value)} />
        <p className="hint mt-1">Die PIN hast du von den Leitern bekommen. PIN vergessen? Frag einfach nach.</p>
      </div>
      <label className="flex items-start gap-2 text-sm text-slate-600">
        <input id="remember" type="checkbox" className="mt-0.5 rounded accent-[rgb(var(--a600))]" checked={p.remember} onChange={(e) => p.onRemember(e.target.checked)} />
        <span>Auf diesem Gerät merken <span className="block text-xs text-slate-400">Dann musst du dich nächstes Mal nicht neu anmelden. Nicht ankreuzen bei fremden oder gemeinsam genutzten Geräten.</span></span>
      </label>
      <button id="login-btn" type="submit" className="btn btn-primary btn-block" disabled={p.busy}>{p.busy ? 'Anmeldung läuft …' : 'Weiter'}</button>
    </form>
  );
}
