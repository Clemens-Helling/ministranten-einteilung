// Druckbereich: hängt per Portal direkt an document.body (das Druck-CSS blendet alles außer #pdf-print-area aus).
import { createPortal, flushSync } from 'react-dom';
import type { ReactNode } from 'react';
import { qrSvg } from '../../lib/qr';
import { getState, setState, useApp } from '../store';
import { slipUrl } from '../actions';
import { closeModals } from '../data';
import { formatDateShort, formatTimeShort } from '../logic/dates';
import { groupText, serviceLabel, type PlanData } from '../logic/service';
import { scheduleTitle } from '../logic/export';
import { isSpecialService } from '../logic/templates';
import type { Gottesdienst, Messdiener } from '../types';

export function PrintArea() {
  const { print } = useApp();
  return createPortal(<div id="pdf-print-area" className="hidden">{print}</div>, document.body);
}

/** Inhalt synchron rendern, danach den Druckdialog öffnen. */
export function printNode(node: ReactNode, alsoCloseModals = false): void {
  flushSync(() => {
    setState({ print: node });
    if (alsoCloseModals) closeModals();
  });
  window.print();
}

const Qr = ({ text, style }: { text: string; style?: React.CSSProperties }) => (
  <div style={style} dangerouslySetInnerHTML={{ __html: qrSvg(text) }} />
);

/** Zettel für die erste Anmeldung (acht pro A4-Seite). */
export function printSlips(people: Messdiener[]): void {
  const pins = getState().pins;
  const logo = new URL('icons/logo-192.png', location.href).href;
  printNode(
    <div className="slips">
      {people.map((m) => (
        <div className="slip" key={m.id}>
          <div className="slip-text">
            <p className="slip-kicker"><img src={logo} alt="" className="slip-logo" />Ministranten Gurtweil</p>
            <p className="slip-name">{m.name}</p>
            <p className="slip-pin-label">Deine PIN</p>
            <p className="slip-pin">{pins[String(m.id)]}</p>
            <p className="slip-help">QR-Code scannen, deinen Namen und die PIN eingeben. Danach kannst du eine eigene PIN wählen.</p>
          </div>
          <div className="slip-qr"><Qr text={slipUrl(String(m.id))} />Zur Mini-Seite</div>
        </div>
      ))}
    </div>,
    true,
  );
}

export function printAttendanceQr(url: string): void {
  printNode(
    <div style={{ textAlign: 'center', paddingTop: 30 }}>
      <h1 style={{ fontSize: 34, color: '#000' }}>Ich bin da!</h1>
      <p style={{ fontSize: 18, margin: '0 0 30px' }}>QR-Code scannen, PIN eingeben und zum Dienst anmelden.</p>
      <Qr text={url} style={{ width: 380, margin: '0 auto' }} />
      <p style={{ fontSize: 14, marginTop: 30 }}>Messdienst</p>
    </div>,
  );
}

export function printSchedule(data: PlanData, items: Gottesdienst[]): void {
  const templates = getState().templates;
  printNode(
    <>
      <h1>{scheduleTitle(items)}</h1>
      <table>
        <thead><tr><th className="c-date">Datum</th><th className="c-day">Wochentag</th><th className="c-time">Uhrzeit</th><th className="c-group">Gruppe</th></tr></thead>
        <tbody>
          {items.map((g) => (
            <tr key={g.id} className={isSpecialService(templates, g) ? 'special' : undefined}>
              <td className="c-date">{formatDateShort(g.date)}</td>
              <td>{serviceLabel(templates, g)}</td>
              <td>{formatTimeShort(g.time)}</td>
              <td>{groupText(data, g)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>,
  );
}
