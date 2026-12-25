import { useEffect, useState } from 'react';
import { toast } from '../lib/toast';

type PdfModule = typeof import('./logic/pdf');

/** Lädt den PDF-Export vorab: das Teilen-Menü öffnet sich nur direkt nach dem Antippen. */
export function usePdf(): PdfModule | null {
  const [pdf, setPdf] = useState<PdfModule | null>(null);
  useEffect(() => { import('./logic/pdf').then(setPdf).catch(() => toast('Der PDF-Export konnte nicht geladen werden. Bitte die Seite neu laden.')); }, []);
  return pdf;
}
