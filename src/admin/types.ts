// Typen der Verwaltung, abgeleitet aus den Tabellen (supabase/*.sql) und der Nutzung im Original.

export type MessdienerType = 'Senior' | 'Junior';

/** Tabelle "messdiener" (id ist Text, days: 0 = Sonntag ... 6 = Samstag). */
export interface Messdiener {
  id: string;
  name: string;
  type: MessdienerType;
  days: number[];
  partners?: string[] | null;
}

/** Tabelle "gottesdienste". */
export interface Gottesdienst {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM (oder HH:MM:SS)
  seniors: number;
  juniors: number;
  anmeldung_token?: string | null;
}

/** Tabelle "assignments": Personen sind als Kopie gespeichert. */
export interface Assignment {
  seniors: Messdiener[];
  juniors: Messdiener[];
}

/** Tabelle "einteilung_statistik": bestätigte Einteilung (Snapshot). */
export interface ConfirmedAssignment {
  gottesdienst_id: string;
  service_date: string;
  service_title: string;
  seniors: Messdiener[];
  juniors: Messdiener[];
  confirmed_at: string;
}

/** Tabelle "abwesenheiten". */
export interface Abwesenheit {
  id: string | number;
  messdiener_id: string;
  von: string;
  bis: string;
  grund?: string | null;
}

/** Zeile aus "anwesenheit" (ohne die Schlüssel). */
export interface AttendanceRecord {
  zeit: string;
  quelle: 'qr' | 'leiter' | string;
}

export type Role = 'admin' | 'leiter';

/** Antwort der Edge Function "benutzer" (action: list). */
export interface UserEntry {
  id: string;
  email: string;
  created_at?: string;
  last_sign_in_at?: string | null;
  rolle: Role | string;
  self?: boolean;
}

export interface UserApiResult {
  ok: boolean;
  error?: string;
  users?: UserEntry[];
}

export interface Template {
  label: string;
  title: string;
  time: string;
  seniors: number;
  juniors: number;
  allMinis: boolean;
  autoApply: boolean;
  weekday: number | null;
}
export type TemplateKey = 'sonntag' | 'freitag' | 'hochfest';
export type Templates = Record<TemplateKey, Template>;

export type TabId = 'dashboard' | 'messdiener' | 'gottesdienste' | 'einteilung' | 'anwesenheit' | 'vorlagen' | 'export';

/** Zeile der Zuverlässigkeits-Statistik. */
export interface StatistikKorrektur {
  messdiener_id: string;
  einsatz_korrektur: number;
  geplant_korrektur: number;
  da_korrektur: number;
}

export interface AttendanceStatRow {
  m: Messdiener;
  planned: number;
  came: number;
  extra: number;
}
