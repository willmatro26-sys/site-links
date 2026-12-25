import express from "express";
import { neon } from "@neondatabase/serverless";

if (!process.env.DATABASE_URL) {
  console.error("Falta a DATABASE_URL no arquivo .env");
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);

await sql`CREATE TABLE IF NOT EXISTS links (
  id SERIAL PRIMARY KEY,
  url TEXT NOT NULL,
  titulo TEXT NOT NULL,
  imagem TEXT
)`;
await sql`ALTER TABLE links ADD COLUMN IF NOT EXISTS criado_em TIMESTAMPTZ DEFAULT now()`;
await sql`ALTER TABLE links ADD COLUMN IF NOT EXISTS canal TEXT`;
await sql`ALTER TABLE links ADD COLUMN IF NOT EXISTS categoria TEXT`;

const app = express();
for (const metodo of ["get", "post", "patch", "delete"]) {
  const original = app[metodo].bind(app);
  app[metodo] = (rota, fn) =>
    fn ? original(rota, (req, res, next) => Promise.resolve(fn(req, res)).catch(next)) : original(rota);
}
app.use(express.json({ limit: "5mb" }));
app.use("/api", (req, res, next) => {
  const senha = process.env.ADMIN_PASSWORD;
  return next();
  if (senha && req.get("x-senha") === encodeURIComponent(senha)) return next();
  res.status(401).json({ erro: "Senha incorreta." });
});
app.use(express.static("public"));
app.get("/", (req, res) => res.redirect("/index.html"));

const decodificar = (t) =>
  t.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

// nome vazio vira NULL no banco
const limparCanal = (t) => (typeof t === "string" && t.trim().slice(0, 80)) || null;

// Lê a página e procura a imagem de capa e o título
async function lerPagina(url) {
  const resultado = { titulo: url.hostname, imagem: null };
  try {
    const r = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(8000),
    });
    const html = await r.text();
    const meta = (nome) => {
      const tags = html.match(/<meta\b[^>]*>/gi) || [];
      const tag = tags.find((t) => new RegExp(`(property|name)=["']${nome}["']`, "i").test(t));
      const c = tag?.match(/content=(["'])(.*?)\1/i)?.[2];
      return c ? decodificar(c) : null;
    };
    const titulo = meta("og:title") || html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1];
    if (titulo?.trim()) resultado.titulo = decodificar(titulo.trim());
    const img = meta("og:image") || meta("twitter:image");
    if (img) resultado.imagem = new URL(img, r.url).href;
  } catch {
    // site fora do ar ou bloqueando: salva só com o endereço
  }
  // sem capa? usa o ícone do site
  resultado.imagem ||= `https://www.google.com/s2/favicons?domain=${url.hostname}&sz=128`;
  return resultado;
}

app.get("/api/links", async (req, res) => {
  res.json(await sql`SELECT * FROM links ORDER BY id DESC`);
});

app.post("/api/links", async (req, res) => {
  let url;
  try {
    url = new URL(req.body.url);
    if (!["http:", "https:"].includes(url.protocol)) throw new Error();
  } catch {
    return res.status(400).json({ erro: "Link inválido." });
  }
  const pagina = await lerPagina(url);
  const foto = req.body.foto?.startsWith("data:image/") ? req.body.foto : null;
  const categorias = ["pornhub", "xred", "eporner", "twitter", "ia"];
  const categoria = categorias.includes(req.body.categoria) ? req.body.categoria : null;
  const [novo] = await sql`
    INSERT INTO links (url, titulo, imagem, canal, categoria)
    VALUES (${url.href}, ${pagina.titulo}, ${foto || pagina.imagem}, ${limparCanal(req.body.canal)}, ${categoria})
    RETURNING *`;
  res.status(201).json(novo);
});

app.patch("/api/links/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.sendStatus(400);
  const [link] = await sql`
    UPDATE links SET canal = ${limparCanal(req.body.canal)} WHERE id = ${id}
    RETURNING *`;
  if (!link) return res.sendStatus(404);
  res.json(link);
});

app.delete("/api/links/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.sendStatus(400);
  await sql`DELETE FROM links WHERE id = ${id}`;
  res.sendStatus(204);
});

// erro do banco: responde sem derrubar o servidor
app.use((erro, req, res, next) => {
  console.error(erro);
  res.status(500).json({ erro: "Erro no banco de dados. Veja o terminal." });
});

if (!process.env.VERCEL) app.listen(3000, "127.0.0.1", () => console.log("Abra http://localhost:3000"));
export default app;