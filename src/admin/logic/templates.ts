// Vorlagen für Gottesdienste (im Browser gespeichert, localStorage).
import type { Gottesdienst, Template, TemplateKey, Templates } from '../types';
import { dowOf } from './dates';

export const DEFAULT_TEMPLATES: Templates = {
  sonntag: { label: 'Sonntag', title: 'Hl. Messe (Sonntag)', time: '10:00', seniors: 1, juniors: 4, allMinis: false, autoApply: true, weekday: 0 },
  freitag: { label: 'Freitag', title: 'Hl. Messe (Freitag)', time: '18:30', seniors: 1, juniors: 2, allMinis: false, autoApply: true, weekday: 5 },
  hochfest: { label: 'Hochfest', title: 'Hochfest', time: '10:00', seniors: 2, juniors: 6, allMinis: true, autoApply: false, weekday: null },
};
export const TEMPLATE_STORAGE_KEY = 'messdiener-templates-v1';
export const TEMPLATE_KEYS: TemplateKey[] = ['sonntag', 'freitag', 'hochfest'];

export function loadTemplates(): Templates {
  const result: Templates = JSON.parse(JSON.stringify(DEFAULT_TEMPLATES));
  try {
    const saved = JSON.parse(localStorage.getItem(TEMPLATE_STORAGE_KEY) || '{}');
    (Object.keys(result) as TemplateKey[]).forEach((k) => {
      if (saved[k]) Object.assign(result[k], saved[k], { weekday: result[k].weekday, label: result[k].label });
    });
  } catch { /* ungültige/blockierte Speicherung -> Standardwerte */ }
  if (result.hochfest) result.hochfest.autoApply = false;
  return result;
}

/** true bei Erfolg, false wenn der Browser das Speichern verweigert. */
export function persistTemplates(t: Templates): boolean {
  try { localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(t)); return true; } catch { return false; }
}
export function clearStoredTemplates(): void {
  try { localStorage.removeItem(TEMPLATE_STORAGE_KEY); } catch { /* ignorieren */ }
}

/** Vorlage, die für ein Datum automatisch gilt (Sonntag/Freitag), sonst null. */
export function getAutoTemplateForDate(templates: Templates, dateStr: string): Template | null {
  if (!dateStr) return null;
  const dow = dowOf(dateStr);
  return Object.values(templates).find((t) => t.autoApply && t.weekday === dow) || null;
}

/** Schlüssel der automatisch geltenden Vorlage (für das Anlegen-Fenster). */
export function getAutoTemplateKey(templates: Templates, dateStr: string): TemplateKey | null {
  const tpl = getAutoTemplateForDate(templates, dateStr);
  if (!tpl) return null;
  return (Object.keys(templates) as TemplateKey[]).find((k) => templates[k] === tpl) ?? null;
}

/** Formularwerte einer Vorlagenkarte (Texte, wie sie in den Feldern stehen). */
export interface TemplateFormEntry {
  title: string;
  time: string;
  seniors: string;
  juniors: string;
  allMinis: boolean;
  autoApply: boolean;
}
export type TemplateForm = Record<TemplateKey, TemplateFormEntry>;

export function templatesToForm(t: Templates): TemplateForm {
  const f = {} as TemplateForm;
  TEMPLATE_KEYS.forEach((k) => {
    f[k] = { title: t[k].title, time: t[k].time, seniors: String(t[k].seniors), juniors: String(t[k].juniors), allMinis: t[k].allMinis, autoApply: t[k].autoApply };
  });
  return f;
}

/** Überträgt die Formularwerte auf eine Kopie der Vorlagen (autoApply gibt es nur bei Karten mit Wochentag). */
export function templatesFromForm(current: Templates, form: TemplateForm): Templates {
  const updated: Templates = JSON.parse(JSON.stringify(current));
  TEMPLATE_KEYS.forEach((k) => {
    const t = updated[k], f = form[k];
    t.title = f.title.trim();
    t.time = f.time.trim();
    t.seniors = Math.max(0, parseInt(f.seniors) || 0);
    t.juniors = Math.max(0, parseInt(f.juniors) || 0);
    t.allMinis = f.allMinis;
    if (t.weekday !== null) t.autoApply = f.autoApply;
  });
  return updated;
}

/** Gottesdienste mit eigenem Titel (z. B. Gründonnerstag, Ostersonntag) gelten als Hochfest. */
export function isSpecialService(templates: Templates, g: Pick<Gottesdienst, 'title'>): boolean {
  const regular = ['', 'hl. messe'];
  (['sonntag', 'freitag'] as const).forEach((k) => regular.push((templates[k].title || '').trim().toLowerCase()));
  return !regular.includes((g.title || '').trim().toLowerCase());
}
