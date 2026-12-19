// Kleiner Store für den Zustand der Verwaltung (entspricht state.* und den Globals des Originals).
import { useSyncExternalStore, type ReactNode } from 'react';
import type {
  Abwesenheit, Assignment, AttendanceRecord, ConfirmedAssignment, Gottesdienst, Messdiener, StatistikKorrektur,
  Role, TabId, Templates, UserEntry,
} from './types';
import { loadTemplates } from './logic/templates';

export type ModalState =
  | null
  | { type: 'messdiener'; id: string | null; seq: number }
  | { type: 'gottesdienst'; seq: number }
  | { type: 'edit'; id: string; seq: number }
  | { type: 'slips'; seq: number }
  | { type: 'user'; seq: number }
  | { type: 'abwesenheit'; personId: string; seq: number }
  | { type: 'statistik'; kind: 'einteilung' | 'zuverlaessigkeit'; seq: number };

export interface AppState {
  // Daten
  messdiener: Messdiener[];
  gottesdienste: Gottesdienst[];
  assignments: Record<string, Assignment>;
  confirmedAssignments: Record<string, ConfirmedAssignment>;
  confirmationStatsError: string | null;
  absences: Abwesenheit[];
  pins: Record<string, string>;
  pinChanged: Record<string, boolean>;
  signups: Record<string, string[]>;
  attendance: Record<string, Record<string, AttendanceRecord>>;
  attendanceKey: string | null;
  statistikKorrekturen: Record<string, StatistikKorrektur>;
  // Sitzung
  signedIn: boolean;
  activeUserId: string | null;
  email: string;
  role: Role;
  offlineAt: number | null;
  // Oberfläche
  tab: TabId;
  tabNonce: number;
  scheduleStart: string;
  scheduleEnd: string;
  assignAll: boolean;
  modal: ModalState;
  revealedPins: string[];
  jobBusy: boolean;
  users: UserEntry[] | null;
  usersError: string | null;
  templates: Templates;
  print: ReactNode | null;
}

export const emptyData = () => ({
  messdiener: [] as Messdiener[],
  gottesdienste: [] as Gottesdienst[],
  assignments: {} as Record<string, Assignment>,
  confirmedAssignments: {} as Record<string, ConfirmedAssignment>,
  confirmationStatsError: null as string | null,
  absences: [] as Abwesenheit[],
  pins: {} as Record<string, string>,
  pinChanged: {} as Record<string, boolean>,
  signups: {} as Record<string, string[]>,
  attendance: {} as Record<string, Record<string, AttendanceRecord>>,
  attendanceKey: null as string | null,
  statistikKorrekturen: {} as Record<string, StatistikKorrektur>,
});

let state: AppState = {
  ...emptyData(),
  signedIn: false,
  activeUserId: null,
  email: '',
  role: 'leiter',
  offlineAt: null,
  tab: 'dashboard',
  tabNonce: 0,
  scheduleStart: '',
  scheduleEnd: '',
  assignAll: false,
  modal: null,
  revealedPins: [],
  jobBusy: false,
  users: null,
  usersError: null,
  templates: loadTemplates(),
  print: null,
};

const listeners = new Set<() => void>();
export const getState = (): AppState => state;
export function setState(patch: Partial<AppState>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
function subscribe(cb: () => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}
export function useApp(): AppState {
  return useSyncExternalStore(subscribe, getState);
}
export const isAdmin = (): boolean => state.role === 'admin';
