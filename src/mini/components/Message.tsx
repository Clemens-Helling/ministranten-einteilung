import { useEffect, useRef } from 'react';
import type { MessageKind } from '../types';

export interface Msg { text: string; kind: MessageKind; n: number }

/** Meldungsfeld (#message). Scrollt bei jeder neuen Meldung ins Bild. */
export function Message({ msg }: { msg: Msg | null }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (msg) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [msg]);
  if (!msg) return <div id="message" role="alert" className="hidden text-sm rounded-lg p-3 border" />;
  return (
    <div id="message" ref={ref} role="alert" className={'text-sm rounded-lg p-3 border ' + (msg.kind === 'ok' ? 'msg-ok' : 'msg-bad')}>
      {msg.text}
    </div>
  );
}
