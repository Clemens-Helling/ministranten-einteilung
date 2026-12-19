import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../../lib/supabase';

export { SUPABASE_URL };

// Adresse der Edge Function (steht im Supabase-Dashboard unter Edge Functions in der URL-Spalte)
export const CALENDAR_FUNCTION = 'rapid-task';
// Web-Push: Name der Edge Function "push" und der öffentliche VAPID-Schlüssel
// (erzeugen mit: npx web-push generate-vapid-keys). Leer lassen = keine Push-Nachrichten.
export const PUSH_FUNCTION = 'push';
export const VAPID_PUBLIC_KEY = 'BHSlU182JvRltDkgd6ADh3gEbTaI3g7iRTKD8leGOULHlkTvULtMgVOIUr8DspafxgR9kkbA1Mf5hBCv5quHXD0';

// Keine Sitzung speichern, damit die Leiter-Anmeldung im selben Browser nicht gestört wird.
// (Eigener Client statt des gemeinsamen aus lib/supabase.ts, der die Sitzung speichert. Der eigene
// storageKey vermeidet nur die Warnung wegen mehrerer Clients; gespeichert wird ohnehin nichts.)
export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false, storageKey: 'mini-sb-auth' },
});
