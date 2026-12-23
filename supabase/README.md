# Supabase local — Moda Commerce

Consulte o [README principal](../README.md) para instalação no Windows e o [contrato do banco](../docs/database.md) para modelo, permissões e futuras reservas de checkout/PDV.

Com Docker Desktop ativo, execute na raiz do projeto:

```powershell
npm.cmd run db:start
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run setup:local
npm.cmd run db:test:local
npm.cmd run db:test:api
npx.cmd supabase db lint --schema public,private --fail-on error
```

Esses comandos usam o ambiente local. Não adicionar `--remote` nem usar produção. `db:seed` é idempotente e não apaga o banco; `db:reset` só deve ser usado para descartar todos os dados locais.

Studio: http://127.0.0.1:55323. API: porta 55321. Banco: porta 55322. As vitrines continuam em http://localhost:3000 e usam o catálogo publicado.

Versionar migrations, seed, testes e configuração sem segredos. Estados `.temp/`, `.branches/` e arquivos reais `.env` ficam fora do Git. Os testes usam membros comuns; credenciais administrativas servem apenas ao preparo/limpeza de identidades temporárias e nunca são enviadas ao aplicativo.
