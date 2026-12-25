// Typen für die Rückgaben der Supabase-RPCs (siehe supabase/*.sql)
export type Id = string | number;

export interface Person { id: Id; name: string }

/** Nur im Arbeitsspeicher: id/pin/name der angemeldeten Person. */
export interface Session { id: string; pin: string; name: string }

export interface Absence { id: Id; von: string; bis: string; grund?: string | null }

/** Gemeinsame Form der meisten RPC-Antworten. */
export interface RpcBase { ok?: boolean; error?: string }

export interface AbsenceGetResult extends RpcBase { abwesenheiten?: Absence[]; pin_geaendert?: boolean }
export interface AbsenceListResult extends RpcBase { abwesenheiten: Absence[] }

export interface Dienst { id: Id; datum: string; zeit?: string | null; titel?: string | null; team?: string | null; art?: 'alle' | 'freiwillige' | null }
export interface MyServicesResult extends RpcBase { dienste: Dienst[] }

// Vertretung
export interface InboxEingang { id: Id; gottesdienst_id: Id; von: string; datum: string; zeit?: string | null; titel?: string | null }
export interface InboxAusgang { gottesdienst_id: Id; an: string; status: string; datum: string; zeit?: string | null; titel?: string | null }
export interface InboxData extends RpcBase { eingang?: InboxEingang[]; ausgang?: InboxAusgang[] }
export interface Kandidat { id: Id; name: string; status?: string | null; passt?: boolean }
export interface CandidatesResult extends RpcBase { kandidaten: Kandidat[] }
export interface SubRequestResult extends RpcBase { angefragt: number }

// Tauschbörse
export interface Slot { datum: string; zeit?: string | null; titel?: string | null }
export interface SwapVorschlagFuerMich extends Slot { id: Id; von: string; gottesdienst_id: Id }
export interface SwapMeine extends Slot {
  id: Id; gottesdienst_id: Id; modus: string; vorschlaege: SwapVorschlagFuerMich[];
}
export interface SwapOption extends Slot { gottesdienst_id: Id }
export interface SwapAngebot extends Slot {
  id: Id; gottesdienst_id: Id; modus: string; von: string; optionen: SwapOption[]; vorgeschlagen: Id[];
}
export interface SwapErledigt extends Slot { modus: string; mit: string }
export interface SwapEigenerVorschlag extends Slot {
  id: Id; status: string; von: string; dafuer_titel?: string | null; dafuer_datum: string; dafuer_zeit?: string | null;
}
export interface SwapData extends RpcBase {
  meine: SwapMeine[]; angebote: SwapAngebot[]; erledigt: SwapErledigt[]; vorschlaege: SwapEigenerVorschlag[];
}
/** Zustand der Tauschbörse: Daten oder (technischer) Fehlertext. */
export interface SwapState { data?: SwapData; error?: string }

// Einchecken
export interface CheckinDienst { id: Id; titel?: string | null; zeit?: string | null; eingeteilt?: boolean; eingetragen?: string | null }
export interface CheckinResult extends RpcBase { dienste?: CheckinDienst[] }

// Anmeldung per Link
export interface SignupInfo extends RpcBase { datum: string; titel?: string | null; zeit?: string | null; closed?: boolean }
export interface SignupGet extends RpcBase { angemeldet: boolean }

export interface CalendarLink extends RpcBase { token: string }

export type MessageKind = 'ok' | 'error';
export type MiniView = 'services' | 'swap' | 'absence' | 'settings';
