import { pool } from './database.js';
type Db = { query(text: string, values?: unknown[]): Promise<{ rows: any[] }> };

const bookingTotals = `
  SELECT user_id, count(*)::int AS bookings,
    count(*) FILTER (WHERE status='completed')::int AS stamps,
    max(date) FILTER (WHERE status='completed') AS last_visit,
    min(date) FILTER (WHERE status IN ('scheduled','confirmed') AND date >= (now() AT TIME ZONE 'America/Sao_Paulo')::date::text) AS next_visit,
    (array_agg(client_phone ORDER BY created_at DESC))[1] AS phone,
    (array_agg(client_name ORDER BY created_at DESC))[1] AS booking_name
  FROM public.bookings WHERE user_id IS NOT NULL GROUP BY user_id`;

/** Every account created on the site, with its stamps. Call only after checking for the administrator. */
export async function listCustomers(db: Db = pool) {
  try {
    // Accounts live in the schema managed by Neon Auth. Read as JSON so a renamed column never breaks the panel.
    const { rows } = await db.query(`
      WITH totals AS (${bookingTotals}), accounts AS (SELECT u.id::text AS id, to_jsonb(u) AS data FROM neon_auth."user" u)
      SELECT a.id, coalesce(nullif(a.data->>'name',''), t.booking_name, '') AS name, coalesce(a.data->>'email','') AS email,
        coalesce(a.data->>'createdAt', a.data->>'created_at') AS created_at, coalesce(t.phone,'') AS phone,
        coalesce(t.bookings,0) AS bookings, coalesce(t.stamps,0) AS stamps, t.last_visit, t.next_visit
      FROM accounts a LEFT JOIN totals t ON t.user_id=a.id
      WHERE NOT EXISTS (SELECT 1 FROM private.admin_users x WHERE x.user_id=a.id)
      ORDER BY 4 DESC NULLS LAST, 1 LIMIT 2000`);
    return { customers: rows, complete: true };
  } catch (e: any) {
    if (!['42P01', '3F000', '42501'].includes(e?.code)) throw e;
    console.error('Account directory unavailable', e.code);
    const { rows } = await db.query(`
      SELECT user_id AS id, booking_name AS name, '' AS email, NULL AS created_at, phone, bookings, stamps, last_visit, next_visit
      FROM (${bookingTotals}) t WHERE NOT EXISTS (SELECT 1 FROM private.admin_users x WHERE x.user_id=t.user_id) ORDER BY 2 LIMIT 2000`);
    return { customers: rows, complete: false };
  }
}
