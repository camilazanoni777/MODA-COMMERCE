# Moda Commerce

- Aplicação white label multiempresa para marcas de moda com lojas físicas. Cada empresa terá identidade própria; o isolamento dos dados entre empresas é requisito das próximas etapas.
- Visão futura: vitrine, catálogo por cor e tamanho, checkout online, painel da equipe, filiais, locais de estoque e PDV no navegador do computador.
- Integração com maquininha fica para o futuro. Ao desenvolver o PDV, simular pagamentos em desenvolvimento.
- Entregue: Next.js (App Router), TypeScript, Tailwind CSS, ESLint, npm e duas vitrines locais em `/loja/casa-lume` e `/loja/linha-violeta`. Home do projeto contém os acessos.
- Vitrines em components/store e app/loja. Editorial em data/brands.ts. Use lib/storefront.ts com cliente anônimo, views storefront_* e RPC storefront_catalog por slug. Sem fallback para data/products.ts, que serve só aos testes antigos. Rotas dinâmicas com notFound e no-store.
- Sacola local v1 por slug. Preço anterior só para aviso. Revisar pelo servidor em /loja/[slug]/sacola/revisar, centavos inteiros, sem saldos exatos, reserva ou pagamento.
- Painel em /painel com Supabase Auth. Revalidar sessão, empresa, filial e papel no servidor em cada operação. Arquivos .local/ e .env.local são privados. Não publicar nem executar migrations em produção.
- Tenant em todas as relações via FKs compostas. RLS usa `auth.uid()` e associação ativa; não confiar em empresa/papel informados pelo cliente. Administração de membros é reservada ao processo confiável; não expor autopromoção de papel.
- Migration aditiva `20261222000100`: categorias, coleções, imagens e atribuições por filial. Owner = administrador, manager = gerente, sales = operador de caixa. `access_scope` company/branches e `member_branches` determinam acesso a locais/caixas/saldos. Caixa não faz ajuste administrativo; gerente de filial não edita catálogo global.
- Catálogo normalizado: usar `products.category_id`, `categories`, `collections`, `product_collections` e `product_images`; campos legados category/image_paths estão preservados, mas não são fonte do painel. Views públicas derivam das tabelas normalizadas.
- Seed: sete identidades estáveis, Centro/Norte na Casa Lume, dois caixas na Centro, variante Areia/M com uma unidade e Areia/G esgotada. Não confundir saldo por local com total da empresa. Aplicar evolução com `npm run db:migrate` e `npm run db:seed`, sem reset de dados existentes.
- Estoque: `physical >= reserved >= 0`, `available` gerado. Escrita somente via RPC transacional com autoria/idempotência/histórico imutável. Reserva real e venda da última unidade ficam para a próxima etapa; seguir o contrato documentado.
- Público lê apenas views `storefront_*` com campos explícitos e disponibilidade booleana; não expor saldo exato, membros ou histórico. Funções definer ficam em `private` com `search_path` vazio; fachada pública invoker.
- Nunca enviar `SUPABASE_SECRET_KEY`/`service_role` ao navegador. `.env.example` só contém nomes, valores vazios e comentários. Não usar chave privilegiada como substituto da sessão do membro no painel.
- `npm run test:db` executa SQL em Postgres embutido com Auth simulado. Supabase local também validado com `npm run db:test:local`, lint SQL e `npm run db:test:api` (duas identidades Auth/JWT reais, temporárias e removidas ao final). Testar painel e vitrines com npm run test:painel, npm run test:storage e npm run test:routes.
- Docker local usa portas 5532x para coexistir com outro projeto: API 55321, banco 55322 e Studio 55323. Não interromper o outro projeto nem usar suas portas/dados. Testes reais usam exclusivamente `supabase_db_moda-commerce`; não apontar para produção.
- Usar português na interface e documentação. README.md contém os comandos e o estado da implementação.
- Preservar `.agents/`. Não versionar credenciais nem arquivos `.env` reais; `.env.example`, se necessário futuramente, deve conter apenas exemplos sem segredos.
- Validar com `npm run test`, `npm run lint`, `npm run typecheck` e `npm run build`, além do fluxo no navegador. Testes Node com remoção de tipos exigem Node >=22.6 (ambiente usa Node 24). Consultar a documentação da versão instalada antes de mudanças no framework.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
