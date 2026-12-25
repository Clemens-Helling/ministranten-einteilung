// Erzeugt Miniplan, PIN-Zettel und Anwesenheits-QR als echte PDF-Dateien (window.print() geht in der installierten App oft nicht).
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import qrcode from 'qrcode-generator';
import type { Gottesdienst, Messdiener, Templates } from '../types';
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

/** QR-Code als gefüllte Quadrate (bleibt beim Drucken scharf). */
function drawQr(doc: jsPDF, text: string, x: number, y: number, size: number): void {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  const n = q.getModuleCount();
  const cell = size / n;
  doc.setFillColor(0, 0, 0);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      // minimal überlappen, damit keine hellen Fugen entstehen
      if (q.isDark(r, c)) doc.rect(x + c * cell, y + r * cell, cell + 0.02, cell + 0.02, 'F');
    }
  }
}

export interface Slip { person: Messdiener; pin: string; url: string }

/** Zettel für die erste Anmeldung: acht pro A4-Seite (je 90 x 62 mm). */
export function buildSlipsPdf(slips: Slip[], logo: string | null): Blob {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 90, H = 62;
  slips.forEach(({ person, pin, url }, i) => {
    if (i > 0 && i % 8 === 0) doc.addPage();
    const x = 15 + (i % 2) * W;
    const y = 15 + Math.floor((i % 8) / 2) * H;

    doc.setLineWidth(0.3);
    doc.setDrawColor(85);
    doc.setLineDashPattern([1.5, 1], 0);
    doc.rect(x, y, W, H);
    doc.setLineDashPattern([], 0);

    const left = x + 5;
    const textWidth = W - 5 - 5 - 4 - 30; // Ränder, Abstand, QR-Spalte
    if (logo) doc.addImage(logo, 'PNG', left, y + 5, 8, 8, 'logo');
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(85);
    doc.text('Ministranten Gurtweil', left + (logo ? 10 : 0), y + 10);
    doc.setFont('helvetica', 'bold').setFontSize(15).setTextColor(0);
    // lange Namen verkleinern statt abschneiden
    let size = 15;
    let name = doc.splitTextToSize(person.name, textWidth) as string[];
    while (name.length > 2 && size > 8) name = doc.setFontSize(--size).splitTextToSize(person.name, textWidth) as string[];
    doc.text(name, left, y + 20);
    const below = y + 20 + (name.length - 1) * 6;
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(85);
    doc.text('Deine PIN', left, below + 8);
    doc.setFont('courier', 'bold').setFontSize(22).setTextColor(0);
    doc.text(pin, left, below + 16, { charSpace: 1 });
    doc.setFont('helvetica', 'normal').setFontSize(7.5).setTextColor(51);
    const help = doc.splitTextToSize('QR-Code scannen, deinen Namen und die PIN eingeben. Danach kannst du eine eigene PIN wählen.', textWidth) as string[];
    doc.text(help, left, y + H - 4 - (help.length - 1) * 3.2);

    const qrX = x + W - 35;
    drawQr(doc, url, qrX, y + 14, 30);
    doc.setFontSize(7).setTextColor(85);
    doc.text('Zur Mini-Seite', qrX + 15, y + 48, { align: 'center' });
  });
  return doc.output('blob');
}

/** Aushang für die Sakristei. */
export function buildAttendancePdf(url: string): Blob {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const center = 105;
  doc.setFont('helvetica', 'bold').setFontSize(34);
  doc.text('Ich bin da!', center, 40, { align: 'center' });
  doc.setFont('helvetica', 'normal').setFontSize(14);
  doc.text('QR-Code scannen, PIN eingeben und zum Dienst anmelden.', center, 54, { align: 'center' });
  drawQr(doc, url, center - 55, 70, 110);
  doc.setFontSize(11);
  doc.text('Messdienst', center, 196, { align: 'center' });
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
