// Aktionen mit Datenbankzugriff (Messdiener, Gottesdienste, Abwesenheiten, Anwesenheit, Zugänge, Einteilung).
import { supabase } from '../lib/supabase';
import { toast } from '../lib/toast';
import { getState, isAdmin, setState } from './store';
import { saveCache } from './cache';
import { closeModals, loadDataFromDB, nextSeq } from './data';
import { inPeriod, shortDate, todayString } from './logic/dates';
import { partnerIds, absenceCandidates, upcomingAbsencesOf } from './logic/availability';
import { randomPin, randomPassword, randomToken } from './logic/random';
import { computeAutoAssignment } from './logic/assign';
import { openAssignment, openKindOf, OPEN_LABEL, type OpenKind } from './logic/service';
import { clearStoredTemplates, loadTemplates, persistTemplates, templatesFromForm, type TemplateForm } from './logic/templates';
import type { Abwesenheit, ConfirmedAssignment, Messdiener, MessdienerType, TemplateKey, UserApiResult } from './types';

const NO_ADMIN = 'Nur Admins dürfen Messdiener verwalten.';

export function periodServices() {
  const s = getState();
  return inPeriod(s.gottesdienste, s.scheduleStart, s.scheduleEnd);
}

// ---------- Zwischenablage ----------
export async function copyWithToast(text: string, okMessage: string, promptLabel: string): Promise<void> {
  try { await navigator.clipboard.writeText(text); toast(okMessage); }
  catch { prompt(promptLabel, text); }
}

// ---------- Links ----------
export function miniUrl(search: string): string {
  const u = new URL('mini.html', location.href);
  u.search = search; u.hash = '';
  return u.href;
}
export const absenceUrl = () => miniUrl('');
export const slipUrl = (id: string) => miniUrl('?m=' + encodeURIComponent(id));
export function attendanceUrl(): string {
  const key = getState().attendanceKey;
  if (!key) return '';
  const u = new URL('mini.html', location.href);
  u.search = '?k=' + key;
  return u.href;
}
export function signupUrl(token: string): string {
  const u = new URL('mini.html', location.href);
  u.search = '?t=' + token;
  return u.href;
}

export function copyAbsenceUrl() {
  const url = absenceUrl();
  return copyWithToast(url, 'Link kopiert:\n' + url, 'Link zum Kopieren:');
}

// ---------- PINs ----------
export function togglePin(id: string): void {
  const r = getState().revealedPins;
  setState({ revealedPins: r.includes(id) ? r.filter((x) => x !== id) : [...r, id] });
}

export async function resetPin(id: string): Promise<void> {
  if (!isAdmin()) { toast(NO_ADMIN); return; }
  const m = getState().messdiener.find((x) => String(x.id) === String(id));
  if (!m || !confirm(`Für ${m.name} eine neue PIN erzeugen? Die bisherige gilt dann nicht mehr.`)) return;
  const pin = randomPin();
  const { error } = await supabase.from('mini_pins').upsert([{ messdiener_id: String(id), pin, pin_geaendert: false, failed_attempts: 0, locked_until: null }]);
  if (error) { toast('Die PIN konnte nicht gespeichert werden: ' + error.message); return; }
  setState({ revealedPins: [...getState().revealedPins, String(id)] });
  await loadDataFromDB();
  toast(`Neue PIN für ${m.name}: ${pin}`);
}

export async function generateMissingPins(): Promise<void> {
  if (!isAdmin()) { toast(NO_ADMIN); return; }
  const s = getState();
  const missing = s.messdiener.filter((m) => !s.pins[String(m.id)] && !s.pinChanged[String(m.id)]);
  if (missing.length === 0) { toast('Alle Minis haben bereits eine PIN.'); return; }
  if (!confirm(`Für ${missing.length} Mini(s) ohne PIN jetzt eine PIN erzeugen?`)) return;
  const rows = missing.map((m) => ({ messdiener_id: String(m.id), pin: randomPin(), pin_geaendert: false, failed_attempts: 0, locked_until: null }));
  const { error } = await supabase.from('mini_pins').upsert(rows);
  if (error) { toast('PINs konnten nicht gespeichert werden: ' + error.message + '\n\nHast du das SQL aus supabase/abwesenheiten.sql in Supabase ausgeführt?'); return; }
  await loadDataFromDB();
  toast(`${rows.length} PIN(s) erzeugt. Zum Anzeigen tippst du in der Spalte „PIN" auf die Punkte, oder du druckst Zettel.`);
}

// ---------- Messdiener ----------
export function openMessdienerModal(id?: string | null): void {
  if (!isAdmin()) { toast(NO_ADMIN); return; }
  const m = id ? getState().messdiener.find((x) => String(x.id) === String(id)) : null;
  setState({ modal: { type: 'messdiener', id: m ? m.id : null, seq: nextSeq() } });
}

export function openSlipsModal(): void {
  if (!isAdmin()) { toast(NO_ADMIN); return; }
  setState({ modal: { type: 'slips', seq: nextSeq() } });
}

export function partnerErrorMessage(error: { message: string }): string {
  const hint = /partners/i.test(error.message)
    ? '\n\nIn Supabase fehlt vermutlich die Spalte "partners" in der Tabelle "messdiener".'
    : '';
  return 'Speichern fehlgeschlagen: ' + error.message + hint;
}

// Partnerschaft ist wechselseitig: bei den betroffenen Personen wird id ergänzt bzw. entfernt
async function syncPartnerLinks(personId: string, oldIds: string[], newIds: string[]) {
  const pid = String(personId);
  const added = newIds.filter((id) => !oldIds.includes(id));
  const removed = oldIds.filter((id) => !newIds.includes(id));
  for (const otherId of [...added, ...removed]) {
    const other = getState().messdiener.find((x) => String(x.id) === otherId);
    if (!other) continue;
    const list = partnerIds(other).filter((id) => id !== pid);
    if (added.includes(otherId)) list.push(pid);
    const { error } = await supabase.from('messdiener').update({ partners: list }).eq('id', other.id);
    if (error) return error;
  }
  return null;
}

// Eingeteilte Personen sind in "assignments" als Kopie gespeichert -> Namen dort mit aktualisieren.
// Wechselt die Rolle, wird die Person aus bestehenden Einteilungen entfernt.
async function syncAssignmentsForMessdiener(person: Messdiener) {
  const sid = String(person.id);
  for (const [gid, a] of Object.entries(getState().assignments)) {
    const inS = (a.seniors || []).some((p) => String(p.id) === sid);
    const inJ = (a.juniors || []).some((p) => String(p.id) === sid);
    if (!inS && !inJ) continue;
    const roleKept = (inS && person.type === 'Senior') || (inJ && person.type === 'Junior');
    const refresh = (list: Messdiener[]) => (list || []).flatMap((p) => (String(p.id) !== sid ? [p] : (roleKept ? [person] : [])));
    await supabase.from('assignments').upsert([{ gottesdienst_id: gid, seniors: refresh(a.seniors), juniors: refresh(a.juniors) }]);
  }
}

export interface MessdienerForm {
  name: string;
  type: MessdienerType;
  days: number[];
  partners: string[];
  pinInput: string;
}

export async function saveMessdiener(form: MessdienerForm, editingId: string | null): Promise<void> {
  if (!isAdmin()) { toast(NO_ADMIN); return; }
  const name = form.name.trim();
  const { type, days } = form;
  const partners = [...form.partners];
  const pinInput = form.pinInput.trim();
  if (!name) { toast('Bitte Namen eingeben.'); return; }
  if (pinInput && !/^\d{4}$/.test(pinInput)) { toast('Die PIN muss aus genau 4 Ziffern bestehen.'); return; }
  let savedId: string;

  if (editingId !== null) {
    const id = editingId;
    const old = getState().messdiener.find((x) => String(x.id) === String(id));
    const oldPartners = partnerIds(old);
    const payload: { name: string; type: MessdienerType; days: number[]; partners?: string[] } = { name, type, days };
    // Spalte nur ansprechen, wenn sie genutzt wird (ohne Partner bleibt alles abwärtskompatibel)
    if (partners.length > 0 || (old && Array.isArray(old.partners))) payload.partners = partners;
    const { error } = await supabase.from('messdiener').update(payload).eq('id', id);
    if (error) { toast(partnerErrorMessage(error)); return; }
    const linkError = await syncPartnerLinks(id, oldPartners, partners);
    if (linkError) toast(partnerErrorMessage(linkError));
    await syncAssignmentsForMessdiener({ ...(old || {}), id, name, type, days, ...(payload.partners ? { partners } : {}) } as Messdiener);
    savedId = id;
  } else {
    const id = Date.now().toString();
    const row: { id: string; name: string; type: MessdienerType; days: number[]; partners?: string[] } = { id, name, type, days };
    if (partners.length > 0) row.partners = partners;
    const { error } = await supabase.from('messdiener').insert([row]);
    if (error) { toast(partnerErrorMessage(error)); return; }
    const linkError = await syncPartnerLinks(id, [], partners);
    if (linkError) toast(partnerErrorMessage(linkError));
    savedId = id;
  }

  // PIN speichern (leer = vorhandene behalten, sonst neu erzeugen)
  const s = getState();
  const existingPin = s.pins[String(savedId)];
  const hasChangedPin = !!s.pinChanged[String(savedId)];
  const pin = pinInput || existingPin || (hasChangedPin ? null : randomPin());
  if (pin && pin !== existingPin) {
    const { error: pinError } = await supabase.from('mini_pins')
      .upsert([{ messdiener_id: String(savedId), pin, pin_geaendert: false, failed_attempts: 0, locked_until: null }]);
    if (pinError) toast('Der Mini wurde gespeichert, die PIN aber nicht: ' + pinError.message + '\n\nHast du das SQL aus supabase/abwesenheiten.sql in Supabase ausgeführt?');
  }
  closeModals();
  loadDataFromDB();
}

export async function deleteMessdiener(id: string): Promise<void> {
  if (!isAdmin()) { toast(NO_ADMIN); return; }
  await supabase.from('messdiener').delete().eq('id', id);
  const sid = String(id);
  await supabase.from('abwesenheiten').delete().eq('messdiener_id', sid);
  await supabase.from('mini_pins').delete().eq('messdiener_id', sid);
  for (const other of getState().messdiener.filter((x) => partnerIds(x).includes(sid))) {
    await supabase.from('messdiener').update({ partners: partnerIds(other).filter((p) => p !== sid) }).eq('id', other.id);
  }
  loadDataFromDB();
}

// ---------- Gottesdienste ----------
export interface GottesdienstCreateForm { title: string; date: string; time: string; seniors: string; juniors: string }

export async function saveGottesdienst(f: GottesdienstCreateForm): Promise<void> {
  const seniors = parseInt(f.seniors);
  const juniors = parseInt(f.juniors);
  if (!f.date) { toast('Bitte Datum angeben.'); return; }
  await supabase.from('gottesdienste').insert([{ id: Date.now().toString(), title: f.title, date: f.date, time: f.time, seniors, juniors }]);
  closeModals();
  loadDataFromDB();
}

export async function deleteGottesdienst(id: string): Promise<void> {
  await supabase.from('gottesdienste').delete().eq('id', id);
  await supabase.from('assignments').delete().eq('gottesdienst_id', id);
  loadDataFromDB();
}

export interface GottesdienstEditForm { title: string; date: string; time: string; seniors: string; juniors: string }

export async function saveGottesdienstEdit(
  id: string,
  f: GottesdienstEditForm,
  selection: { Senior: Messdiener[]; Junior: Messdiener[] },
): Promise<void> {
  const title = f.title.trim();
  const { date, time } = f;
  const seniors = parseInt(f.seniors) || 0;
  const juniors = parseInt(f.juniors) || 0;
  if (!title) { toast('Bitte Anlass / Titel angeben.'); return; }
  if (!date) { toast('Bitte Datum angeben.'); return; }

  const { error } = await supabase.from('gottesdienste').update({ title, date, time, seniors, juniors }).eq('id', id);
  if (error) { toast('Speichern fehlgeschlagen: ' + error.message); return; }

  const { error: aErr } = await supabase.from('assignments').upsert([{
    gottesdienst_id: id,
    seniors: selection.Senior,
    juniors: selection.Junior,
  }]);
  if (aErr) { toast('Gottesdienst gespeichert, aber die Einteilung nicht: ' + aErr.message); return; }

  const confirmed = getState().confirmedAssignments[String(id)];
  if (confirmed) {
    const updatedSnapshot = {
      gottesdienst_id: String(id),
      service_date: date,
      service_title: title,
      seniors: selection.Senior,
      juniors: selection.Junior,
      confirmed_at: confirmed.confirmed_at || new Date().toISOString(),
    };
    const { error: statsErr } = await supabase.from('einteilung_statistik').upsert([updatedSnapshot]);
    if (statsErr) { toast('Einteilung gespeichert, aber die bestätigte Statistik nicht aktualisiert: ' + statsErr.message); return; }
    void notifyAssigned([String(id)]);
  }

  closeModals();
  loadDataFromDB();
}

export async function deleteGottesdienstFromEdit(id: string): Promise<void> {
  if (!confirm('Diesen Gottesdienst wirklich löschen?')) return;
  closeModals();
  await deleteGottesdienst(id);
}

// ---------- Anmeldung per Link ----------
export async function refreshSignups(id: string): Promise<void> {
  const g = getState().gottesdienste.find((x) => String(x.id) === String(id));
  if (!g || !g.anmeldung_token) return;
  const { data } = await supabase.from('anmeldungen').select('messdiener_id').eq('gottesdienst_id', String(g.id));
  if (!data) return;
  setState({ signups: { ...getState().signups, [String(g.id)]: data.map((r) => String(r.messdiener_id)) } });
}

function patchService(id: string, patch: { anmeldung_token: string | null }) {
  setState({ gottesdienste: getState().gottesdienste.map((x) => (String(x.id) === String(id) ? { ...x, ...patch } : x)) });
}

export async function createSignupLink(id: string): Promise<void> {
  const token = randomToken();
  const { error } = await supabase.from('gottesdienste').update({ anmeldung_token: token }).eq('id', id);
  if (error) { toast('Der Link konnte nicht erstellt werden. Wurde supabase/anmeldungen.sql schon ausgeführt?'); return; }
  patchService(id, { anmeldung_token: token });
}

export async function endSignupLink(id: string): Promise<void> {
  if (!confirm('Der Link funktioniert danach nicht mehr. Bisherige Anmeldungen werden gelöscht. Link beenden?')) return;
  const { error } = await supabase.from('gottesdienste').update({ anmeldung_token: null }).eq('id', id);
  if (error) { toast('Der Link konnte nicht beendet werden.'); return; }
  await supabase.from('anmeldungen').delete().eq('gottesdienst_id', String(id));
  patchService(id, { anmeldung_token: null });
  setState({ signups: { ...getState().signups, [String(id)]: [] } });
}

export function copySignupLink(token: string) {
  const url = signupUrl(token);
  return copyWithToast(url, 'Link kopiert:\n' + url, 'Link zum Kopieren:');
}

// ---------- Anwesenheit ----------
/** true bei Erfolg. */
export async function toggleAttendance(gid: string, mid: string, checked: boolean): Promise<void> {
  const key = String(gid);
  let error;
  const s = getState();
  if (checked) {
    ({ error } = await supabase.from('anwesenheit').upsert([{ gottesdienst_id: key, messdiener_id: String(mid), quelle: 'leiter' }]));
    if (!error) {
      setState({ attendance: { ...s.attendance, [key]: { ...(s.attendance[key] || {}), [String(mid)]: { zeit: new Date().toISOString(), quelle: 'leiter' } } } });
    }
  } else {
    ({ error } = await supabase.from('anwesenheit').delete().eq('gottesdienst_id', key).eq('messdiener_id', String(mid)));
    if (!error && s.attendance[key]) {
      const rest = { ...s.attendance[key] };
      delete rest[String(mid)];
      setState({ attendance: { ...s.attendance, [key]: rest } });
    }
  }
  if (error) toast('Das konnte nicht gespeichert werden. Wurde supabase/anwesenheit.sql schon ausgeführt?');
}

export function copyAttendanceUrl() {
  const url = attendanceUrl();
  if (!url) { toast('Der QR-Code ist noch nicht eingerichtet. Bitte supabase/anwesenheit.sql ausführen.'); return; }
  return copyWithToast(url, 'Link kopiert:\n' + url, 'Link zum Kopieren:');
}

export async function resetAttendanceKey(): Promise<void> {
  if (!isAdmin()) { toast('Nur Admins können einen neuen Code erzeugen.'); return; }
  if (!confirm('Der aufgehängte QR-Code funktioniert danach nicht mehr und muss neu ausgedruckt werden. Neuen Code erzeugen?')) return;
  const { data, error } = await supabase.rpc('attendance_key_reset');
  if (error || !data) { toast('Das hat nicht geklappt.'); return; }
  setState({ attendanceKey: data });
}

// ---------- Abwesenheiten ----------
export const ABSENCE_ME_KEY = 'messdiener-absence-me';

export function openAbsenceModal(preselectId?: string | null): void {
  const s = getState();
  const list = absenceCandidates(s.messdiener, isAdmin());
  if (list.length === 0) { toast(isAdmin() ? 'Es sind noch keine Messdiener angelegt.' : 'Es sind noch keine Leiter angelegt.'); return; }
  let id: string | null = preselectId != null ? String(preselectId) : null;
  if (!id) { try { id = localStorage.getItem(ABSENCE_ME_KEY); } catch { /* ignorieren */ } }
  if (!list.some((m) => String(m.id) === String(id))) id = list.length === 1 ? String(list[0].id) : '';
  setState({ modal: { type: 'abwesenheit', personId: id || '', seq: nextSeq() } });
}

export async function saveAbsence(f: { id: string; von: string; bis: string; grund: string }): Promise<boolean> {
  const { id, von, bis } = f;
  const grund = f.grund.trim();
  const s = getState();
  if (!id || !absenceCandidates(s.messdiener, isAdmin()).some((m) => String(m.id) === String(id))) { toast('Bitte wähle aus, wer abwesend ist.'); return false; }
  if (!von || !bis || bis < von || bis < todayString()) { toast('Bitte prüfe die Daten: „Bis" darf nicht vor „Von" liegen und nicht in der Vergangenheit.'); return false; }
  if ((new Date(`${bis}T12:00:00`).getTime() - new Date(`${von}T12:00:00`).getTime()) / 86400000 > 366) { toast('Der Zeitraum darf höchstens ein Jahr umfassen.'); return false; }
  if (!grund || grund.length > 100) { toast('Bitte gib einen kurzen Grund an (höchstens 100 Zeichen).'); return false; }
  if (upcomingAbsencesOf(s.absences, id).length >= 50) { toast('Es sind schon 50 Abwesenheiten eingetragen. Lösche zuerst alte Einträge.'); return false; }

  const { data, error } = await supabase.from('abwesenheiten').insert([{ messdiener_id: String(id), von, bis, grund }]).select();
  if (error) { toast('Die Abwesenheit konnte nicht gespeichert werden: ' + error.message); return false; }

  setState({ absences: [...(getState().absences || []), ...((data || []) as Abwesenheit[])] });
  saveCache();
  try { localStorage.setItem(ABSENCE_ME_KEY, String(id)); } catch { /* ignorieren */ }
  toast('Abwesenheit eingetragen.');
  return true;
}

export async function deleteAbsence(absId: string): Promise<void> {
  const s = getState();
  const a = (s.absences || []).find((x) => String(x.id) === String(absId));
  if (!a || !absenceCandidates(s.messdiener, isAdmin()).some((m) => String(m.id) === String(a.messdiener_id))) return;
  if (!confirm('Diese Abwesenheit löschen?')) return;
  const { error } = await supabase.from('abwesenheiten').delete().eq('id', a.id);
  if (error) { toast('Die Abwesenheit konnte nicht gelöscht werden: ' + error.message); return; }
  setState({ absences: getState().absences.filter((x) => String(x.id) !== String(absId)) });
  saveCache();
  toast('Abwesenheit gelöscht.');
}

// ---------- Leiter-Zugänge (nur Admins, Edge Function "benutzer") ----------
const USERS_FUNCTION = 'benutzer';

async function userApi(body: Record<string, unknown>): Promise<UserApiResult> {
  const { data, error } = await supabase.functions.invoke(USERS_FUNCTION, { body });
  if (error && !data) {
    let msg = 'Die Verwaltung ist nicht erreichbar. Wurde die Edge Function "' + USERS_FUNCTION + '" bereitgestellt?';
    try { const j = await (error as unknown as { context: Response }).context.json(); if (j && j.error) msg = j.error; } catch { /* ignorieren */ }
    return { ok: false, error: msg };
  }
  return data || { ok: false, error: 'Keine Antwort.' };
}

export async function loadUsers(): Promise<void> {
  if (!isAdmin()) return;
  const res = await userApi({ action: 'list' });
  if (!res.ok) { setState({ usersError: res.error ?? '' }); return; }
  setState({ users: res.users ?? [], usersError: null });
}

export function openUserModal(): void {
  setState({ modal: { type: 'user', seq: nextSeq() } });
}

/** Ergebnis: true bei Erfolg (Fenster zeigt dann die Zugangsdaten). */
export async function createUser(emailRaw: string, password: string, rolle: string): Promise<boolean> {
  const email = emailRaw.trim().toLowerCase();
  const res = await userApi({ action: 'create', email, password, rolle });
  if (!res.ok) { toast(res.error); return false; }
  loadUsers();
  return true;
}

export async function setUserRole(email: string, rolle: string): Promise<void> {
  const res = await userApi({ action: 'set_role', email, rolle });
  if (!res.ok) toast(res.error);
  loadUsers();
}

export async function resetUserPassword(id: string): Promise<void> {
  const pw = randomPassword();
  const u = getState().users?.find((x) => x.id === id);
  if (!u || !confirm(`Für ${u.email} ein neues Passwort setzen? Das alte gilt dann nicht mehr.`)) return;
  const res = await userApi({ action: 'reset_password', id, password: pw });
  if (!res.ok) { toast(res.error); return; }
  prompt(`Neues Passwort für ${u.email} (bitte weitergeben):`, pw);
}

export async function deleteUser(id: string): Promise<void> {
  const u = getState().users?.find((x) => x.id === id);
  if (!u || !confirm(`Zugang von ${u.email} löschen? Die Person kann sich danach nicht mehr anmelden.`)) return;
  const res = await userApi({ action: 'delete', id });
  if (!res.ok) toast(res.error);
  loadUsers();
}

// ---------- Vorlagen ----------
export function saveTemplatesFromForm(form: TemplateForm, showMessage: boolean): boolean {
  const updated = templatesFromForm(getState().templates, form);
  setState({ templates: updated });
  if (!persistTemplates(updated)) { toast('Vorlagen konnten in diesem Browser nicht gespeichert werden.'); return false; }
  if (showMessage) toast('Vorlagen gespeichert.');
  return true;
}

/** true, wenn zurückgesetzt wurde. */
export function resetTemplates(): boolean {
  if (!confirm('Alle Vorlagen auf die Standardwerte zurücksetzen?')) return false;
  clearStoredTemplates();
  setState({ templates: loadTemplates() });
  return true;
}

export async function applyTemplateToExisting(key: TemplateKey, form: TemplateForm): Promise<void> {
  if (!saveTemplatesFromForm(form, false)) return;
  const s = getState();
  const t = s.templates[key];
  const targets = s.gottesdienste.filter((g) => new Date(`${g.date}T12:00:00`).getDay() === t.weekday);
  if (targets.length === 0) { toast(`Keine Gottesdienste am ${t.label} vorhanden.`); return; }
  if (!confirm(`Anzahl (mindestens ${t.seniors} Leiter, ${t.juniors} weitere Minis) bei ${targets.length} Gottesdienst(en) am ${t.label} überschreiben? Titel und Uhrzeit bleiben unverändert.`)) return;
  const { error } = await supabase.from('gottesdienste').update({ seniors: t.seniors, juniors: t.juniors }).in('id', targets.map((g) => g.id));
  if (error) { toast('Fehlgeschlagen: ' + error.message); return; }
  await loadDataFromDB();
  toast('Vorlage angewendet.');
}

// ---------- Einteilung ----------
/** Eine einzelne Messe bestätigen. */
export function confirmOne(id: string): Promise<void> {
  return confirmSchedule(String(id));
}

/** Eingeteilte Minis per Push informieren. Der Server schickt je Messe und Person nur einmal. */
async function notifyAssigned(gids: string[]): Promise<void> {
  const { data, error } = await supabase.functions.invoke<{ gesendet?: number }>('push', { body: { action: 'einteilung', gids } });
  if (error) { toast('Die Benachrichtigungen konnten nicht verschickt werden.'); return; }
  if (data?.gesendet) toast(data.gesendet === 1 ? '1 Mini benachrichtigt.' : `${data.gesendet} Minis benachrichtigt.`);
}

/** Setzt "Freiwillige vor" bzw. "Alle" und speichert sofort; erneutes Antippen leert die Einteilung wieder. */
export async function toggleOpenService(id: string, kind: OpenKind): Promise<void> {
  const s = getState();
  const g = s.gottesdienste.find((x) => String(x.id) === String(id));
  if (!g) return;
  const current = s.assignments[id];
  const active = openKindOf(current);
  const hasNames = !active && !!current && (current.seniors || []).length + (current.juniors || []).length > 0;
  if (hasNames && !confirm(`Die eingeteilten Namen durch „${OPEN_LABEL[kind]}“ ersetzen?`)) return;
  const next = active === kind ? { seniors: [], juniors: [] } : openAssignment(kind);

  const { error } = await supabase.from('assignments').upsert([{ gottesdienst_id: id, ...next }]);
  if (error) { toast('Speichern fehlgeschlagen: ' + error.message); return; }
  const confirmed = s.confirmedAssignments[String(id)];
  if (confirmed) {
    const { error: statsErr } = await supabase.from('einteilung_statistik').upsert([{ ...confirmed, ...next }]);
    if (statsErr) toast('Gespeichert, aber die bestätigte Statistik nicht: ' + statsErr.message);
  }
  await loadDataFromDB();
}

export async function confirmSchedule(onlyId?: string): Promise<void> {
  await loadDataFromDB();
  if (getState().confirmationStatsError) {
    toast('Bestätigen nicht möglich. Bitte supabase/einteilung_statistik.sql im Supabase SQL-Editor ausführen.');
    return;
  }
  const items = onlyId
    ? getState().gottesdienste.filter((g) => String(g.id) === onlyId)
    : periodServices();
  if (items.length === 0) { toast(onlyId ? 'Diesen Gottesdienst gibt es nicht mehr.' : 'Keine Gottesdienste im gewählten Zeitraum gefunden.'); return; }
  if (onlyId) {
    const g = items[0];
    const a = getState().assignments[g.id];
    if (!a || !((a.seniors || []).length + (a.juniors || []).length)) { toast('Noch niemand eingeteilt, da gibt es nichts zu bestätigen.'); return; }
    if (!confirm(`„${g.title || 'Gottesdienst'}“ am ${shortDate(g.date)} bestätigen? Die Einsätze zählen dann in Statistik und künftiger Verteilung.`)) return;
  } else if (!confirm(`Die Einteilungen für ${items.length} Gottesdienst(e) bestätigen? Bestätigte Einsätze zählen in Statistik und künftiger Verteilung. Bereits bestätigte Einteilungen dieser Gottesdienste werden aktualisiert; gelöschte Gottesdienste bleiben in der Statistik erhalten.`)) return;

  const s = getState();
  const confirmedAt = new Date().toISOString();
  const rows: ConfirmedAssignment[] = items.map((g) => {
    const a = s.assignments[g.id] || s.confirmedAssignments[String(g.id)] || { seniors: [], juniors: [] };
    return {
      gottesdienst_id: String(g.id),
      service_date: g.date,
      service_title: g.title || '',
      seniors: a.seniors || [],
      juniors: a.juniors || [],
      confirmed_at: confirmedAt,
    };
  });
  const { error } = await supabase.from('einteilung_statistik').upsert(rows);
  if (error) { toast('Bestätigen fehlgeschlagen: ' + error.message + '\nBitte supabase/einteilung_statistik.sql ausführen.'); return; }
  const confirmedAssignments = { ...getState().confirmedAssignments };
  rows.forEach((row) => { confirmedAssignments[row.gottesdienst_id] = row; });
  setState({ confirmedAssignments });
  saveCache();
  toast('Einteilung bestätigt. Sie zählt jetzt in Statistik und künftiger Verteilung.');
  void notifyAssigned(rows.map((r) => r.gottesdienst_id));
}

export async function runAutoAssign(): Promise<void> {
  await loadDataFromDB(); // aktuelle Abwesenheiten der Minis berücksichtigen
  const s = getState();
  const targets = periodServices();
  if (targets.length === 0) {
    toast('Keine Gottesdienste im gewählten Zeitraum gefunden.');
    return;
  }
  const result = computeAutoAssignment({
    messdiener: s.messdiener,
    absences: s.absences,
    assignments: s.assignments,
    confirmedAssignments: s.confirmedAssignments,
    statistikKorrekturen: s.statistikKorrekturen,
    templates: s.templates,
    targets,
    allMinis: s.assignAll,
  });
  const assignments = { ...s.assignments };
  result.forEach(({ gottesdienst, assignment }) => { assignments[gottesdienst.id] = assignment; });
  setState({ assignments });
  const failed: string[] = [];
  for (const { gottesdienst, assignment } of result) {
    const { error } = await supabase.from('assignments').upsert([{
      gottesdienst_id: gottesdienst.id,
      seniors: assignment.seniors,
      juniors: assignment.juniors,
    }]);
    if (error) failed.push(String(gottesdienst.id));
  }
  await loadDataFromDB();
  if (failed.length) {
    toast(`Einteilung für ${failed.length} Gottesdienst(e) konnte nicht gespeichert werden. Bitte Verbindung und Berechtigungen prüfen.`);
    return;
  }
  toast('Dienstplan erfolgreich generiert!');
}
