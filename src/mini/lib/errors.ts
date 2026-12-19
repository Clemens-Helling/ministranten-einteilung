import type { RpcError } from './rpc';

const TEXTS: Record<string, string> = {
  wrong: 'Die PIN stimmt nicht.',
  locked: 'Zu viele Fehlversuche. Bitte versuche es in 15 Minuten noch einmal.',
  nopin: 'Für dich ist noch keine PIN hinterlegt. Frag bitte einen Leiter.',
  grund: 'Bitte gib einen kurzen Grund an (höchstens 100 Zeichen).',
  dates: 'Bitte prüfe die Daten: „Bis“ darf nicht vor „Von“ liegen und muss in der Zukunft enden.',
  limit: 'Du hast schon sehr viele Einträge. Lösche alte oder melde dich bei den Leitern.',
  closed: 'Das geht hier nicht (mehr): Der Gottesdienst ist vorbei, du bist dafür nicht eingeteilt oder das Einchecken ist noch nicht offen.',
  nomatch: 'Das passt nicht zusammen. Leiter und Kinder können nur untereinander tauschen, und niemand darf an dem Tag schon eingeteilt oder abwesend sein.',
  notfound: 'Dieser Link ist nicht (mehr) gültig. Frag bitte einen Leiter.',
  format: 'Die PIN besteht aus genau 4 Ziffern.',
  same: 'Die neue PIN muss anders sein als die bisherige.',
  mismatch: 'Die beiden PINs sind nicht gleich.',
  empty: 'Niemand ausgewählt oder die Personen kommen nicht (mehr) in Frage.',
  gone: 'Diese Anfrage gibt es nicht mehr. Vielleicht wurde der Dienst schon vergeben.',
  already: 'Du bist bei diesem Gottesdienst schon eingeteilt.',
  absent: 'An diesem Tag hast du eine Abwesenheit eingetragen. Lösche sie zuerst, wenn du doch kannst.',
  badkey: 'Dieser QR-Code ist nicht (mehr) gültig. Bitte scanne den aktuellen Code in der Sakristei.',
};

export function errorText(code?: string | null): string {
  return (code && Object.hasOwn(TEXTS, code) ? TEXTS[code] : '') || 'Das hat leider nicht geklappt. Bitte versuche es später noch einmal.';
}

/** Technischer Fehler der Datenbank: fehlende Einrichtung klar benennen, sonst den echten Text zeigen. */
export function rpcProblem(error: RpcError | null | undefined): string {
  const text = (error && error.message) || 'unbekannt';
  const code = (error && error.code) || '';
  const detail = ` (Technisch: ${code ? code + ': ' : ''}${text})`;
  if (code === 'PGRST202' || /find the function/i.test(text))
    return 'Die Tauschbörse ist in der Datenbank noch nicht eingerichtet. Bitte supabase/tauschboerse.sql im Supabase-SQL-Editor ausführen.' + detail;
  return 'Fehler in der Datenbank.' + detail;
}
