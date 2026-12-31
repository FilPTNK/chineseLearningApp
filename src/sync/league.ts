import type { SupabaseClient } from '@supabase/supabase-js';

/** What `league()` in supabase/migrations returns. */
export type LeagueView =
  | { joined: false }
  | {
      joined: true;
      tier: number;
      week: string;
      /** When the week ends (ms). */
      ends: number;
      members: { name: string; xp: number; me: boolean }[];
      last: { week: string; tier: number; rank: number; moved: number; size: number } | null;
    };

/** Reads the caller's league, or joins or leaves it first. Null when this project has no leagues yet. */
export async function callLeague(client: SupabaseClient, joining?: boolean): Promise<LeagueView | null> {
  const { data, error } = await (joining === undefined ? client.rpc('league') : client.rpc('league_join', { joining }));
  if (error?.code === 'PGRST202') return null;
  if (error) throw new Error(error.message);
  return data as LeagueView;
}

/** How many of a group move up and down. The same sums as league_settle(). */
export function zones(size: number, tier: number, top: number): { up: number; down: number } {
  if (size < 3) return { up: 0, down: 0 };
  return { up: tier < top ? Math.min(7, Math.ceil(size / 4)) : 0, down: size >= 10 && tier > 1 ? Math.min(5, Math.floor(size / 6)) : 0 };
}
