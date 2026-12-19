import { createContext, useContext } from 'react';
import type { MessageKind, Session } from './types';

/** Meldungsfeld oben auf der Seite (entspricht showMessage im Original; leerer Text blendet aus). */
export type ShowMessage = (text: string, kind?: MessageKind) => void;
export const MessageContext = createContext<ShowMessage>(() => {});
export const useMessage = (): ShowMessage => useContext(MessageContext);

export interface MiniApi {
  session: Session;
  /** Dienste, Vertretungs-Posteingang und Tauschbörse neu laden (loadServices). */
  reload: () => Promise<void>;
  /** Tauschbörsen-RPC aufrufen und danach alles neu laden. Gibt true bei Erfolg zurück. */
  swapCall: (fn: string, args: Record<string, unknown>, okText?: string) => Promise<boolean>;
}
export const MiniContext = createContext<MiniApi | null>(null);
export function useMini(): MiniApi {
  const v = useContext(MiniContext);
  if (!v) throw new Error('MiniContext fehlt');
  return v;
}
