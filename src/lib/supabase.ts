import { createClient } from '@supabase/supabase-js';

// Der anon-Key ist öffentlich vorgesehen; maßgeblich sind die Row-Level-Security-Regeln in supabase/*.sql.
// Über .env (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) lässt sich das Projekt wechseln.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL ?? 'https://wkeccnqquqwszbjhdfqo.supabase.co';
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ??
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndrZWNjbnFxdXF3c3piamhkZnFvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI3NjYwNzcsImV4cCI6MjEwODM0MjA3N30.FhbXCHfHV0H0vBp5GVF9J-vADXJ65eJ61-OMjQ2-PpY';

export { SUPABASE_URL, SUPABASE_ANON_KEY };
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
