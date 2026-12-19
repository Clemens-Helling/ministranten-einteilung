// Zwischenspeicher: zuletzt gesehene Daten sofort zeigen, auch ohne Netz.
import { getState } from './store';
import type { AppState } from './store';

const CACHE_KEY = 'messdiener-cache-v1';

export type CacheData = Pick<AppState, 'messdiener' | 'gottesdienste' | 'assignments' | 'confirmedAssignments' | 'absences' | 'signups' | 'attendance' | 'statistikKorrekturen'> & { user: string | null; at: number };

export function saveCache(): void {
  const s = getState();
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      user: s.activeUserId, at: Date.now(),
      messdiener: s.messdiener, gottesdienste: s.gottesdienste, assignments: s.assignments,
      confirmedAssignments: s.confirmedAssignments,
      absences: s.absences, signups: s.signups, attendance: s.attendance,
      statistikKorrekturen: s.statistikKorrekturen,
    }));
  } catch { /* ignorieren */ }
}

export function loadCache(): Partial<CacheData> | null {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
    if (!c || c.user !== getState().activeUserId) return null;
    return c;
  } catch { return null; }
}

export function clearCache(): void {
  try { localStorage.removeItem(CACHE_KEY); } catch { /* ignorieren */ }
}

/** Cache-Inhalt als Patch für den Store (mit Fallbacks wie im Original). */
export function cachePatch(c: Partial<CacheData>) {
  return {
    messdiener: c.messdiener || [],
    gottesdienste: c.gottesdienste || [],
    assignments: c.assignments || {},
    confirmedAssignments: c.confirmedAssignments || {},
    absences: c.absences || [],
    signups: c.signups || {},
    attendance: c.attendance || {},
    statistikKorrekturen: c.statistikKorrekturen || {},
  };
}
