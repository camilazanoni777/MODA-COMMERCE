// Executa todo o arquivo em uma única sessão local; o CLI db query aceita só um statement.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";

try {
  const directory = new URL('../supabase/tests/', import.meta.url);
  for (const name of readdirSync(directory).filter((name) => name.endsWith('.sql')).sort()) {
    execFileSync("docker", ["exec", "-i", "supabase_db_moda-commerce", "psql", "-X", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"], {
      input: readFileSync(new URL(name, directory)),
      stdio: ["pipe", "pipe", "pipe"],
    });
    console.log(`${name}: aprovado no banco local, com ROLLBACK.`);
  }
  console.log("SQL aprovado no Supabase local: RLS, FKs, autoria, idempotência e estoque. Alterações de teste revertidas por ROLLBACK.");
} catch (error) {
  console.error(error.stderr?.toString() || "Não foi possível testar o banco local. Confira se o Supabase do Moda Commerce está ativo.");
  process.exitCode = 1;
}
