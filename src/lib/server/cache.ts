import { query } from "./db.ts";

export async function cached<T>(key: string, days: number): Promise<T | null> {
  try {
    const rows = await query<{ data: T }>(`select data from market_cache where key = $1 and created_at > now() - make_interval(days => $2)`, [key, days]);
    return rows[0]?.data ?? null;
  } catch {
    return null;
  }
}

export async function remember(key: string, data: unknown) {
  try {
    await query(
      `insert into market_cache (key, data, created_at) values ($1, $2::jsonb, now())
       on conflict (key) do update set data = excluded.data, created_at = now()`,
      [key, JSON.stringify(data)],
    );
  } catch {}
}
