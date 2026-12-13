import { sb } from './client';
import type { RpcBase } from '../types';

export interface RpcError { message?: string; code?: string }

/** Dünner Typ-Wrapper um sb.rpc: gleiche Namen und Parameter wie im Original. */
export async function rpc<T = RpcBase>(fn: string, args?: Record<string, unknown>): Promise<{ data: T | null; error: RpcError | null }> {
  const { data, error } = await sb.rpc(fn, args);
  return { data: (data ?? null) as T | null, error };
}
