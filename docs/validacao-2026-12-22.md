# Validação local — 22/12/2026

Pasta: `C:\Users\Particular\Documents\MODA-COMMERCE`. O Docker e o Supabase local estavam ativos. Nenhum reset, publicação ou migration remota foi executado. As vitrines continuam lendo os dados locais.

## Arquivos novos

- `supabase/migrations/20261222000100_catalog_and_branch_access.sql`
- `supabase/tests/catalog_branches.sql`
- `scripts/seed-supabase-local.mjs`

## Arquivos atualizados

- `supabase/seed.sql`: segunda filial/local, gerente e caixa com escopo, catálogo normalizado, variantes esgotadas e uma unidade disponível.
- `supabase/tests/foundation.sql`: novos dados e verificações de papel comum, esgotados, proteção de caixas e saldo por local.
- `scripts/check-supabase-api.mjs`: quatro identidades Auth comuns, bloqueios por filial/empresa, integridade após ajuste rejeitado e projeções públicas.
- `scripts/check-supabase-db.mjs`: executa ambos os arquivos SQL no container local.
- `tests/database.test.mjs`: executa ambos os arquivos SQL em instalação limpa descartável.
- `package.json`: comandos `db:migrate` e `db:seed`.
- `.env.example`: nomes de variáveis com placeholders vazios e orientação de chave exclusivamente no servidor.
- `AGENTS.md`, `README.md`, `supabase/README.md`, `docs/database.md`: modelo e instruções atualizados.
- `docs/validacao-2026-12-22.md`: este registro.

As migrations `20261221000100` e `20261221000200` foram preservadas. A terceira migra categorias/imagens existentes e mantém os campos legados para leitura, sem apagar produtos ou estoque.

## Comandos executados e resultados

| Comando | Resultado |
| --- | --- |
| `npm.cmd run test:db` | 19 testes/grupos aprovados em Postgres embutido, migrations do zero e seed repetido sem duplicação |
| `npm.cmd run db:migrate` | Migration `20261222000100` aplicada no banco local existente, em `127.0.0.1:55322` |
| `npm.cmd run db:seed` | Dados fictícios adicionados sem reset e sem duplicar entradas existentes |
| `npm.cmd run db:test:local` | `catalog_branches.sql` e `foundation.sql` aprovados no Supabase real, com rollback |
| `npm.cmd run db:test:api` | Auth real/JWT/PostgREST aprovados; usuários temporários removidos ao terminar |
| `npx.cmd supabase db lint --schema public,private --fail-on error` | Nenhum erro SQL |
| `npm.cmd test` | 25 testes/grupos aprovados: sacolas + SQL |
| `npm.cmd run lint` | Aprovado, sem avisos |
| `npm.cmd run typecheck` | Aprovado |
| `npm.cmd run build` | Aprovado; 15 páginas geradas |
| `npm.cmd run test:routes` | 17 rotas e 12 imagens aprovadas, incluindo 404 e produto de outra marca |
| `git diff --check` | Sem erro de whitespace nos arquivos rastreados; o repositório ainda não tem um commit inicial |

`npm test` emite um aviso do Node sobre detecção de módulos TypeScript (`MODULE_TYPELESS_PACKAGE_JSON`), sem falha. A configuração existente do Next.js foi preservada.

## O que foi comprovado no banco

- Membro comum com `ROLE authenticated`, sem superuser/BYPASSRLS, lê/escreve a própria empresa e não a outra.
- Gerente da Centro entra estoque na Centro; a Norte mantém suas três unidades. Acesso e movimentação na Norte são bloqueados para esse gerente.
- Operador de caixa vê apenas sua filial, não altera catálogo nem realiza ajuste administrativo.
- FKs rejeitam categoria, coleção, imagem/variante, filial, membro ou local vinculados a outra empresa.
- `physical >= reserved >= 0`, com `available` gerado pelo banco. Ajuste negativo e reserva superior ao físico são rejeitados.
- Saldo/histórico são atômicos; falha induzida ao gravar histórico reverte o saldo. Ajuste inválido não gera movimento parcial.
- A entrada registra autoria, motivo, data e antes/depois. Repetir a mesma requisição não duplica movimento.
- Variantes esgotadas aparecem sem saldo exato na projeção pública. Equipe, saldos, caixas e histórico não são públicos.
- O seed mantém Areia/M com uma unidade disponível; uma baixa local de teste consome essa unidade, uma segunda é recusada e o rollback restaura o estado inicial.

O preparo e a limpeza dos testes usam administração local; as operações verificadas usam RLS e JWTs dos membros. Nenhuma credencial administrativa foi colocada no aplicativo.

## Conferência no navegador

As duas homes foram abertas no Chrome no mesmo navegador. Conferidas as sacolas e seus estados após recarregar:

- Casa Lume: Aurora Areia/M (2) e Terracota/P (1), subtotal R$ 869,70.
- Linha Violeta: Órbita Lilás/P (1), subtotal R$ 129,90.

As seleções existentes foram preservadas, sem misturar as marcas. O teste não depende do banco, pois as vitrines continuam locais.

## Como repetir no Windows

Com Docker Desktop aberto, na raiz do projeto:

```powershell
npm.cmd run db:start
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run db:test:local
npm.cmd run db:test:api
npx.cmd supabase db lint --schema public,private --fail-on error
npm.cmd test
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
```

Em um terminal separado, para conferir as vitrines:

```powershell
npm.cmd run dev
```

Abra http://localhost:3000. Com o servidor ativo, `npm.cmd run test:routes` repete as verificações HTTP. Não há passo manual obrigatório para concluir esta entrega; o ambiente já foi atualizado. Para ver as tabelas, abra http://127.0.0.1:55323.

## Pendente

- Painel/login e leitura do catálogo pelo banco no aplicativo.
- Reservas e venda concorrente da última unidade entre checkout e PDV, incluindo múltiplas conexões. O teste sequencial de uma unidade não comprova concorrência.
- Revalidação completa em celular/leitor de tela. Os testes de navegador desta etapa cobriram homes e sacolas no Chrome.

Nada foi aplicado em produção. Nenhum serviço pago foi criado.
