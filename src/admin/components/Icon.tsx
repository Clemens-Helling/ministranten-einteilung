// Icons (Pfade aus ICON_PATHS des Originals) und das Kalenderblatt.
import type { ReactNode } from 'react';
import { dayNames, monthShort, weekdayShort } from '../logic/dates';

const ICON_PATHS: Record<string, ReactNode> = {
  home: <><rect x="3.5" y="3.5" width="7" height="8" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="5" rx="1.5" /><rect x="13.5" y="11.5" width="7" height="9" rx="1.5" /><rect x="3.5" y="14.5" width="7" height="6" rx="1.5" /></>,
  users: <><circle cx="9" cy="8" r="3.2" /><path d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" /><path d="M16.5 5.2a3.1 3.1 0 0 1 0 5.6M18 14c2 .6 3.5 2.3 3.5 5" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  checklist: <><path d="M10 6.5h10M10 12h10M10 17.5h10" /><path d="m3.5 6.5 1.3 1.3 2.4-2.6M3.5 12l1.3 1.3 2.4-2.6M3.5 17.5l1.3 1.3 2.4-2.6" /></>,
  layout: <><rect x="3.5" y="4" width="17" height="6" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="6.5" rx="1.5" /></>,
  export: <><path d="M12 15V4m0 0L8 8m4-4 4 4" /><path d="M5 13.5V19a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5.5" /></>,
  logout: <><path d="M9.5 4.5H6a1.5 1.5 0 0 0-1.5 1.5v12A1.5 1.5 0 0 0 6 19.5h3.5" /><path d="M15.5 8 19.5 12l-4 4M19.5 12h-10" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <><circle cx="12" cy="12" r="8.5" /><path d="m8.2 12.4 2.6 2.6 5-5.4" /></>,
  contrast: <><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" /></>,
  copy: <><rect x="8.5" y="8.5" width="11" height="11" rx="2" /><path d="M15.5 8.5V6A1.5 1.5 0 0 0 14 4.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" /></>,
  key: <><circle cx="8" cy="15.5" r="3.5" /><path d="m10.5 13 8-8M16 7.5l2.5 2.5M14 9.5l2 2" /></>,
};

export type IconName = keyof typeof ICON_PATHS | 'mark';

export function Icon({ name, size }: { name: IconName; size?: number }) {
  if (name === 'mark') {
    const m = size || 32;
    return <img src="icons/church-logo.png" width={m} height={m} alt="" aria-hidden="true" style={{ objectFit: 'contain' }} />;
  }
  const n = size || 20;
  return (
    <svg viewBox="0 0 24 24" width={n} height={n} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICON_PATHS[name] || null}
    </svg>
  );
}

/** Abreißkalender-Blatt: Hochfeste und besondere Gottesdienste bekommen einen goldenen Kopf. */
export function Leaf({ date, large, special }: { date: string; large?: boolean; special?: boolean }) {
  const [y, m, d] = date.split('-').map(Number);
  const wd = new Date(y, m - 1, d).getDay();
  return (
    <div className={`leaf${large ? ' leaf-lg' : ''}${special ? ' special' : ''}`} aria-hidden="true">
      <div className="leaf-month">{monthShort[m - 1]}</div>
      <div className="leaf-day">{d}</div>
      <div className="leaf-wd">{large ? dayNames[wd] : weekdayShort[wd]}</div>
    </div>
  );
}
