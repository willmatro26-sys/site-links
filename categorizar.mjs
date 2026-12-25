import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);

await sql`ALTER TABLE links ADD COLUMN IF NOT EXISTS categoria TEXT`;
const linhas = await sql`
  UPDATE links SET categoria = CASE
    WHEN url ~* '^https?://([^/]*\.)?pornhub\.' THEN 'pornhub'
    WHEN url ~* '^https?://([^/]*\.)?xvideos\.red' THEN 'xred'
    WHEN url ~* '^https?://([^/]*\.)?eporner\.' THEN 'eporner'
    WHEN url ~* '^https?://([^/]*\.)?(twitter|x)\.com' THEN 'twitter'
  END
  WHERE categoria IS NULL
  RETURNING url, categoria`;
console.table(linhas);