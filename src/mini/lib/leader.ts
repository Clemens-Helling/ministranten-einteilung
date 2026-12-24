import { SUPABASE_URL } from './client';

// Unter diesem Schlüssel merkt sich die Verwaltung die Leiter-Anmeldung (Standard von supabase-js).
const LEADER_SESSION = `sb-${new URL(SUPABASE_URL).hostname.split('.')[0]}-auth-token`;

/** Ist in diesem Browser ein Leiter angemeldet? Nur für die Anzeige; die Verwaltung prüft die Anmeldung selbst. */
export function hasLeaderSession(): boolean {
  try { return !!localStorage.getItem(LEADER_SESSION); } catch { return false; }
}
