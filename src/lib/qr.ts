import qrcode from 'qrcode-generator';

/** QR-Code als SVG-Markup (skalierbar, ohne Rand). */
export function qrSvg(text: string, opts?: { cellSize?: number; margin?: number; scalable?: boolean }): string {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q.createSvgTag({ scalable: true, margin: 0, ...(opts || {}) });
}
