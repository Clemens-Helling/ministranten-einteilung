// localStorage-Zugriff, der nie wirft (z. B. im privaten Modus)
export function store(key: string, value: string): void { try { localStorage.setItem(key, value); } catch { /* ignorieren */ } }
export function recall(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } }
export function forget(key: string): void { try { localStorage.removeItem(key); } catch { /* ignorieren */ } }

// Schlüssel wie im Original (bestehende Anmeldungen bleiben gültig)
export const KEY_ID = 'abwesenheit-mini-id';
export const KEY_PIN = 'abwesenheit-pin';
