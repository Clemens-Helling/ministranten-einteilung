// Lucide-Icons für Verwaltung und Kalenderblatt.
import {
  CalendarDays, CircleCheck, Contrast, Copy, Download, KeyRound, LayoutDashboard,
  LayoutTemplate, ListChecks, LogOut, Plus, Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { dayNames, monthShort, weekdayShort } from '../logic/dates';

const ICONS: Record<string, LucideIcon> = {
  home: LayoutDashboard,
  users: Users,
  calendar: CalendarDays,
  checklist: ListChecks,
  layout: LayoutTemplate,
  export: Download,
  logout: LogOut,
  plus: Plus,
  check: CircleCheck,
  contrast: Contrast,
  copy: Copy,
  key: KeyRound,
};

export type IconName = keyof typeof ICONS | 'mark';

export function Icon({ name, size }: { name: IconName; size?: number }) {
  if (name === 'mark') {
    const m = size || 32;
    return <img src="icons/church-logo.png" width={m} height={m} alt="" aria-hidden="true" style={{ objectFit: 'contain' }} />;
  }
  const n = size || 20;
  const LucideIcon = ICONS[name];
  return LucideIcon ? <LucideIcon size={n} strokeWidth={1.8} aria-hidden="true" /> : null;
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
