// Seed fixo do projeto, exclusivamente no container local. Não apaga dados existentes.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

try {
  execFileSync('docker', ['exec', '-i', 'supabase_db_moda-commerce', 'psql', '-X', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'], {
    input: readFileSync(new URL('../supabase/seed.sql', import.meta.url)),
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  console.log('Seed aplicado no Moda Commerce local sem reset. Entradas existentes não são duplicadas.');
} catch (error) {
  console.error(error.stderr?.toString() || 'Falha no seed. Inicie o Supabase local e aplique as migrations primeiro.');
  process.exitCode = 1;
}
