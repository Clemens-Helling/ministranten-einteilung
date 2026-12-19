import { useState } from 'react';
import { Modal } from '../components/Modal';
import { closeModals } from '../data';
import { copyWithToast, createUser } from '../actions';
import { randomPassword } from '../logic/random';

export function UserModal() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(randomPassword);
  const [role, setRole] = useState('leiter');
  const [busy, setBusy] = useState(false);
  const [creds, setCreds] = useState<string | null>(null);

  const create = async () => {
    setBusy(true);
    const ok = await createUser(email, password, role);
    setBusy(false);
    if (!ok) return;
    setCreds(`Adresse: ${new URL('index.html', location.href).href}\nE-Mail: ${email.trim().toLowerCase()}\nPasswort: ${password}`);
  };

  return (
    <Modal className="max-w-md space-y-4">
      <h3 className="modal-title">Zugang anlegen</h3>
      {creds === null ? (
        <div className="space-y-4">
          <div><label className="label" htmlFor="u-email">E-Mail-Adresse</label><input type="email" id="u-email" className="field" autoComplete="off" placeholder="name@beispiel.de" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div>
            <label className="label" htmlFor="u-password">Passwort</label>
            <div className="flex gap-2">
              <input type="text" id="u-password" className="field font-mono" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" onClick={() => setPassword(randomPassword())} className="btn btn-secondary shrink-0">Erzeugen</button>
            </div>
            <p className="hint mt-1">Mindestens 8 Zeichen. Gib es der Person weiter, sie kann es später selbst ändern.</p>
          </div>
          <div>
            <label className="label" htmlFor="u-role">Rolle</label>
            <select id="u-role" className="field" value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="leiter">Leiter: darf einteilen</option>
              <option value="admin">Admin: darf zusätzlich Messdiener und Zugänge verwalten</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button onClick={closeModals} className="btn btn-quiet">Abbrechen</button>
            <button disabled={busy} onClick={create} className="btn btn-primary">Anlegen</button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-slate-700">Der Zugang ist angelegt. Gib die Zugangsdaten weiter, das Passwort wird nicht noch einmal angezeigt.</p>
          <pre className="field font-mono text-xs whitespace-pre-wrap break-all">{creds}</pre>
          <div className="flex justify-end gap-2">
            <button onClick={() => copyWithToast(creds, 'Zugangsdaten kopiert.', 'Zugangsdaten zum Kopieren:')} className="btn btn-secondary">Kopieren</button>
            <button onClick={closeModals} className="btn btn-primary">Fertig</button>
          </div>
        </div>
      )}
    </Modal>
  );
}
