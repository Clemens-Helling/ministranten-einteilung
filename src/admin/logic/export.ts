// Export: Titel, WhatsApp-Text und Tabellenzeilen für PDF/Druck.
import type { Gottesdienst, Templates } from '../types';
import { formatDateShort, formatTimeShort, monthNames } from './dates';
import { groupText, serviceLabel, type PlanData } from './service';

export function scheduleTitle(items: Gottesdienst[]): string {
  if (items.length === 0) return 'Miniplan';
  const first = parseInt(items[0].date.split('-')[1], 10) - 1;
  const last = parseInt(items[items.length - 1].date.split('-')[1], 10) - 1;
  return first === last ? `Miniplan ${monthNames[first]}` : `Miniplan ${monthNames[first]} bis ${monthNames[last]}`;
}

export function whatsAppText(d: PlanData, templates: Templates, items: Gottesdienst[]): string {
  let text = `*${scheduleTitle(items)}*\n\n`;
  items.forEach((g) => {
    const group = groupText(d, g) || '–';
    text += `*${formatDateShort(g.date)} ${serviceLabel(templates, g)}, ${formatTimeShort(g.time)}*\n${group}\n\n`;
  });
  return text.trim();
}
