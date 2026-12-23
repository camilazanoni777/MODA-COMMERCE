import test from "node:test";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

test("fundacao SQL em Postgres embutido (Auth simulado, nao substitui Supabase)", async (t) => {
  const db = new PGlite();
  try {
    await db.exec(await readFile(new URL("./helpers/auth-bootstrap.sql", import.meta.url), "utf8"));
    const migrations = new URL("../supabase/migrations/", import.meta.url);
    for (const name of (await readdir(migrations)).filter((name) => name.endsWith(".sql")).sort()) {
      await db.exec(await readFile(new URL(name, migrations), "utf8"));
    }
    const seed = await readFile(new URL("../supabase/seed.sql", import.meta.url), "utf8");
    await db.exec(seed);
    await db.exec(seed); // Repetir nao duplica movimentacoes.
    const testsDirectory = new URL("../supabase/tests/", import.meta.url);
    for (const name of (await readdir(testsDirectory)).filter((name) => name.endsWith('.sql')).sort()) {
      const sql = await readFile(new URL(name, testsDirectory), "utf8");
      const [setup, ...cases] = sql.split("-- TEST: ");
      await db.exec(setup);
      for (const section of cases) {
        const newline = section.indexOf("\n");
        await t.test(`${name}: ${section.slice(0, newline).trim()}`, async () => { await db.exec(section.slice(newline + 1)); });
      }
    }
  } finally {
    await db.close();
  }
});
