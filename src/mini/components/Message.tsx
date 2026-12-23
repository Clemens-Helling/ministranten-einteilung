import { useEffect, useState } from 'react';
import type { MessageKind } from '../types';

export interface Msg { text: string; kind: MessageKind; n: number }

/** Meldungsfeld (#message). Erfolge verschwinden von selbst, jede Meldung lässt sich wegtippen. */
export function Message({ msg }: { msg: Msg | null }) {
  const [closed, setClosed] = useState<number | null>(null);
  useEffect(() => {
    if (!msg || msg.kind !== 'ok') return;
    const timer = setTimeout(() => setClosed(msg.n), Math.min(3000 + msg.text.length * 40, 7000));
    return () => clearTimeout(timer);
  }, [msg]);
  if (!msg || msg.n === closed) return <div id="message" role="alert" className="hidden text-sm rounded-lg p-3 border" />;
  return (
    <div key={msg.n} id="message" role="alert" title="Zum Schließen antippen" onClick={() => setClosed(msg.n)}
      className={'text-sm rounded-lg p-3 border cursor-pointer ' + (msg.kind === 'ok' ? 'msg-ok' : 'msg-bad')}>
      {msg.text}
    </div>
  );
}
