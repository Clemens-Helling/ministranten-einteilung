// Erzeugt den Miniplan als echte PDF-Datei (window.print() geht in der installierten App oft nicht).
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Gottesdienst, Templates } from '../types';
import { formatDateShort, formatTimeShort } from './dates';
import { scheduleTitle } from './export';
import { groupText, serviceLabel, type PlanData } from './service';
import { isSpecialService } from './templates';

/** "Miniplan 01.12.2026 bis 31.01.2027.pdf"; ohne gewählte Grenze zählt der erste bzw. letzte Termin. */
export function scheduleFileName(items: Gottesdienst[], start: string, end: string): string {
  const de = (iso: string) => iso.split('-').reverse().join('.');
  const from = start || items[0]?.date || '';
  const to = end || items[items.length - 1]?.date || '';
  const range = from === to ? de(from) : `${de(from)} bis ${de(to)}`;
  return `Miniplan ${range}.pdf`;
}

export function buildSchedulePdf(data: PlanData, templates: Templates, items: Gottesdienst[]): Blob {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFontSize(20);
  doc.setTextColor(91, 155, 213);
  doc.text(scheduleTitle(items), 15, 20);
  autoTable(doc, {
    startY: 28,
    margin: { left: 15, right: 15, top: 15, bottom: 15 },
    theme: 'grid',
    rowPageBreak: 'avoid',
    head: [['Datum', 'Wochentag', 'Uhrzeit', 'Gruppe']],
    body: items.map((g) => [formatDateShort(g.date), serviceLabel(templates, g), formatTimeShort(g.time), groupText(data, g)]),
    styles: { fontSize: 10, textColor: 0, lineColor: 0, lineWidth: 0.2, valign: 'top' },
    headStyles: { fillColor: 255, textColor: 0, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 24, halign: 'center' }, 1: { cellWidth: 36 }, 2: { cellWidth: 24 } },
    didParseCell: (c) => {
      if (c.section === 'body' && isSpecialService(templates, items[c.row.index])) c.cell.styles.fontStyle = 'bolditalic';
    },
  });
  return doc.output('blob');
}

/** Auf dem Handy über das Teilen-Menü (Speichern in Dateien, WhatsApp ...), sonst als Download. */
export async function saveFile(blob: Blob, name: string): Promise<void> {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; }
    catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
