// Total redirects (Copy link in the app, opened), kept in Turso as the download count is: one running number, no
// links, songs or visitors. No database configured (local dev) reads 0 and counts nothing.
import { createClient } from "@libsql/client/web";
import { TURSO_DATABASE_URL, TURSO_AUTH_TOKEN } from "$app/env/private";

const CREATE = "CREATE TABLE IF NOT EXISTS lowkey_redirects (id INTEGER PRIMARY KEY CHECK (id = 1), total INTEGER NOT NULL)";
const total = async (count: boolean) => {
  if (!TURSO_DATABASE_URL) return 0;
  const db = createClient({ url: TURSO_DATABASE_URL, authToken: TURSO_AUTH_TOKEN });
  const [, res] = await db.batch([
    CREATE,
    count
      ? "INSERT INTO lowkey_redirects (id, total) VALUES (1, 1) ON CONFLICT (id) DO UPDATE SET total = total + 1 RETURNING total"
      : "SELECT COALESCE((SELECT total FROM lowkey_redirects WHERE id = 1), 0) AS total",
  ], "write");
  return Number(res.rows[0].total);
};

export const readRedirects = () => total(false);
export const incrementRedirects = () => total(true);
