// Anmeldung, Rolle, Daten laden und Navigation (entspricht loadDataFromDB, switchTab usw. des Originals).
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { toast } from '../lib/toast';
import { emptyData, getState, setState } from './store';
import { cachePatch, clearCache, loadCache, saveCache } from './cache';
import { sortGottesdiensteByDate } from './logic/dates';
import type {
  Abwesenheit, Assignment, AttendanceRecord, ConfirmedAssignment, Gottesdienst, Messdiener, TabId,
} from './types';

export const TABS: TabId[] = ['dashboard', 'messdiener', 'gottesdienste', 'einteilung', 'anwesenheit', 'vorlagen', 'export'];
const HASH_TABS: string[] = ['messdiener', 'gottesdienste', 'einteilung', 'anwesenheit', 'vorlagen', 'export'];

// Edge Function, die die Gottesdienste übernimmt (supabase/functions/sync-gottesdienste)
const SYNC_FUNCTION = 'sync-gottesdienste';

let modalSeq = 0;
export const nextSeq = () => ++modalSeq;

// ---------- Rolle ----------
// Rollen: "admin" darf Messdiener verwalten, "leiter" nur einteilen.
// Maßgeblich ist die Datenbank (supabase/rollen.sql); die Oberfläche blendet nur aus.
export async function loadRole(): Promise<void> {
  try {
    const { data, error } = await supabase.rpc('my_role');
    // Ohne eingerichtete Rollen-Funktion bleibt alles wie bisher (Admin), sonst wäre man ausgesperrt
    setState({ role: error ? 'admin' : (data === 'admin' ? 'admin' : 'leiter') });
  } catch { setState({ role: 'admin' }); }
}

// ---------- Anmeldung ----------
export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error ? error.message : null;
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}

/** Wird bei jeder Änderung der Sitzung aufgerufen (onAuthStateChange). */
export function handleSession(session: Session | null): void {
  if (session) {
    setState({ signedIn: true, email: session.user.email ?? '' });
    if (getState().activeUserId !== session.user.id) {
      setState({ activeUserId: session.user.id });
      // Zuletzt gesehenen Stand sofort zeigen, danach frisch laden
      const c = loadCache();
      if (c) setState(cachePatch(c));
      loadRole().then(loadDataFromDB);
      // Verknüpfung vom App-Symbol (z. B. index.html#anwesenheit)
      const wanted = location.hash.slice(1);
      if (HASH_TABS.includes(wanted)) switchTab(wanted as TabId);
    }
  } else {
    setState({ activeUserId: null, role: 'leiter' });
    clearCache();
    setState({ offlineAt: null, signedIn: false, ...emptyData(), users: null, usersError: null });
  }
}

export async function changeOwnPassword(): Promise<void> {
  const pw = prompt('Neues Passwort (mindestens 8 Zeichen):');
  if (pw === null) return;
  if (pw.length < 8) { toast('Das Passwort braucht mindestens 8 Zeichen.'); return; }
  const { error } = await supabase.auth.updateUser({ password: pw });
  toast(error ? 'Das hat nicht geklappt: ' + error.message : 'Passwort geändert.');
}

// ---------- Navigation und Fenster ----------
export function switchTab(tab: TabId): void {
  setState({ tab, tabNonce: getState().tabNonce + 1 });
  window.scrollTo({ top: 0 });
}

export function openStatistikModal(kind: 'einteilung' | 'zuverlaessigkeit'): void {
  setState({ modal: { type: 'statistik', kind, seq: nextSeq() } });
}

export function closeModals(): void {
  setState({ modal: null });
}

export function openGottesdienstModal(): void {
  setState({ modal: { type: 'gottesdienst', seq: nextSeq() } });
}

export function openGottesdienstEdit(id: string | number): void {
  const g = getState().gottesdienste.find((x) => String(x.id) === String(id));
  if (!g) return;
  setState({ modal: { type: 'edit', id: g.id, seq: nextSeq() } });
}

// ---------- Daten laden ----------
export async function loadDataFromDB(): Promise<void> {
  const { data: mData, error: mErr } = await supabase.from('messdiener').select('*');
  const { data: gData } = await supabase.from('gottesdienste').select('*');
  const { data: aData } = await supabase.from('assignments').select('*');
  // Optional: Tabellen der Abwesenheits-Funktion (fehlen sie noch, bleibt alles leer)
  const { data: abData } = await supabase.from('abwesenheiten').select('*');
  let { data: pinData, error: pinErr } = await supabase.from('mini_pins').select('messdiener_id, pin, pin_geaendert');
  if (pinErr) ({ data: pinData } = await supabase.from('mini_pins').select('messdiener_id, pin')); // SQL noch nicht aktualisiert
  const { data: signData } = await supabase.from('anmeldungen').select('gottesdienst_id, messdiener_id');
  const { data: attData } = await supabase.from('anwesenheit').select('gottesdienst_id, messdiener_id, zeit, quelle');
  const { data: confirmedData, error: confirmedErr } = await supabase.from('einteilung_statistik').select('*');
  const { data: correctionData } = await supabase.from('statistik_korrekturen').select('*');
  const { data: setData } = await supabase.from('einstellungen').select('schluessel, wert').eq('schluessel', 'sakristei_key');

  const attendance: Record<string, Record<string, AttendanceRecord>> = {};
  (attData || []).forEach((r) => {
    (attendance[String(r.gottesdienst_id)] = attendance[String(r.gottesdienst_id)] || {})[String(r.messdiener_id)] = { zeit: r.zeit, quelle: r.quelle };
  });
  const signups: Record<string, string[]> = {};
  (signData || []).forEach((r) => {
    (signups[String(r.gottesdienst_id)] = signups[String(r.gottesdienst_id)] || []).push(String(r.messdiener_id));
  });
  const statistikKorrekturen: Record<string, import('./types').StatistikKorrektur> = {};
  (correctionData || []).forEach((item) => { statistikKorrekturen[String(item.messdiener_id)] = item as import('./types').StatistikKorrektur; });
  setState({
    confirmationStatsError: confirmedErr ? confirmedErr.message : null,
    statistikKorrekturen,
    attendance,
    attendanceKey: (setData && setData[0]) ? (setData[0] as { wert: string }).wert : null,
    signups,
  });

  if (mErr || !mData || !gData) {
    // Offline oder Fehler: zuletzt gespeicherten Stand anzeigen
    const c = loadCache();
    if (c) setState({ ...cachePatch(c), offlineAt: c.at ?? null });
    return;
  }

  const pins: Record<string, string> = {};
  const pinChanged: Record<string, boolean> = {};
  ((pinData || []) as Array<{ messdiener_id: string; pin: string; pin_geaendert?: boolean }>).forEach((r) => {
    // Selbst geänderte PINs sind nur noch ein Hash und werden nie angezeigt
    if (r.pin_geaendert) pinChanged[String(r.messdiener_id)] = true;
    else pins[String(r.messdiener_id)] = r.pin;
  });
  const assignments: Record<string, Assignment> = {};
  (aData || []).forEach((item) => {
    assignments[item.gottesdienst_id] = { seniors: item.seniors, juniors: item.juniors };
  });
  const confirmedAssignments: Record<string, ConfirmedAssignment> = {};
  (confirmedData || []).forEach((item) => {
    confirmedAssignments[String(item.gottesdienst_id)] = item as ConfirmedAssignment;
  });
  setState({
    offlineAt: null,
    absences: (abData || []) as Abwesenheit[],
    pins,
    pinChanged,
    messdiener: mData as Messdiener[],
    gottesdienste: sortGottesdiensteByDate(gData as Gottesdienst[]),
    assignments,
    confirmedAssignments,
  });
  saveCache();
}

// ---------- Gottesdienste übernehmen (Edge Function) ----------
export async function triggerJob(): Promise<void> {
  if (!confirm('Gottesdienste der nächsten 4 Wochen von kath-anderwutach.de übernehmen?')) return;
  setState({ jobBusy: true });
  const { data: res, error } = await supabase.functions.invoke(SYNC_FUNCTION);
  setState({ jobBusy: false });
  if (error) {
    toast('Aktualisierung fehlgeschlagen: ' + error.message);
    return;
  }
  toast(res && res.neu !== undefined
    ? (res.neu + ' neue Gottesdienste übernommen (bis ' + res.bis.split('-').reverse().join('.') + ').')
    : 'Gottesdienste wurden aktualisiert.');
  loadDataFromDB();
}
