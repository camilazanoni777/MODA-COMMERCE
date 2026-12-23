# Fundação de dados — Moda Commerce

As vitrines usam lib/storefront.ts e o cliente anônimo sem cookies. O painel usa o JWT do membro e valida o contexto em lib/admin. As migrations 20261222000200 e 20261222000300 acrescentam identidade, indicadores, Storage e edição de slugs. A 20261223000100 reúne as views existentes na RPC storefront_catalog por loja e produto. O filtro por variante na revisão combina empresa, produto e variante. private.can_supply retorna apenas se a quantidade de 1 a 10 cabe em um local online ativo da empresa. Não soma filiais nem reserva estoque. O servidor descarta o preço informado pelo navegador no cálculo. A memoização React dura uma requisição. HTML, consulta, revisão e fotos do Storage não usam cache compartilhado. Imagens enviadas passam pela rota da loja com o diretório da empresa resolvido no servidor e leitura anônima sujeita à política de publicação. As ilustrações estáticas são públicas.

## Modelo

| Objeto | Responsabilidade |
| --- | --- |
| `companies` | Empresa, slug público e publicação da vitrine |
| `company_members` | Vínculo `auth.users.id`, papel e situação ativa por empresa |
| `member_branches` | Filiais atribuídas ao membro, com FKs de empresa/membro/filial |
| `branches` | Filiais da empresa |
| `stock_locations` | Locais de estoque; filial opcional para permitir centro de distribuição, sinalização de venda online |
| `cash_registers` | Caixas de uma filial; sem integração de terminal/pagamento |
| `categories` | Categoria por empresa, slug e situação ativa |
| `collections` | Coleções por empresa, descrição e publicação |
| `product_collections` | Associação de produtos a coleções, sem cruzar empresas |
| `product_images` | Imagens ordenadas, texto alternativo e variante opcional do mesmo produto |
| `products` | Catálogo interno, categoria, publicação e preço inteiro em centavos |
| `product_variants` | Combinação única de produto/cor/tamanho; SKU normalizado em maiúsculas e único na empresa |
| `stock_balances` | Saldo por empresa, variante e local: físico, reservado, disponível gerado pelo banco |
| `stock_movements` | Histórico imutável de entrada, ajuste e baixa, com motivo, autoria, antes/depois e idempotência |

Todas as relações internas entre objetos de empresa usam FKs compostas com `company_id`. Assim, mesmo uma sessão administrativa não consegue associar uma variante A a produto/local B. IDs e vínculos não são editáveis pela API. Não há exclusão pela API; inativar registros preserva o histórico. Empresas e membros são criados por administração confiável, via SQL nesta etapa; não existe cadastro público que conceda papéis automaticamente.

O Auth é referenciado somente pela chave primária `auth.users.id`. A identidade efetiva de cada operação vem de `auth.uid()`, nunca de um parâmetro de autor enviado pelo navegador. Para remover uma pessoa da operação, inativar sua associação: o histórico conserva a referência. Não apagar usuários/membros com movimentações.

## Papéis e acesso

| Papel ativo | Consultar operação | Editar catálogo | Movimentar estoque |
| --- | --- | --- | --- |
| `owner` (administrador) | Empresa inteira | Sim | Empresa inteira |
| `manager`, escopo `company` | Empresa inteira | Sim | Empresa inteira |
| `manager`, escopo `branches` | Filiais atribuídas | Não; pode editar dados das filiais atribuídas | Locais das filiais atribuídas |
| `stock_operator` | Conforme escopo | Não | Conforme escopo |
| `sales` (operador de caixa) | Filiais atribuídas | Não | Não nesta etapa |
| `viewer` | Conforme escopo | Não | Não |

Nenhum papel pode criar empresas, editar membros/papéis/atribuições, excluir histórico ou gravar saldos diretamente pela API. Todas as 14 tabelas internas têm RLS e grants explícitos. `owner` exige `access_scope = 'company'`; `sales` exige `access_scope = 'branches'`. Uma associação de filial não pode apontar para outra empresa. Sem filiais atribuídas, um membro de escopo `branches` não consulta nem altera estoque. Locais de distribuição sem filial exigem escopo empresarial. Administração de membros/atribuições continua via processo confiável, não por autoatribuição do cliente.

O catálogo interno é compartilhado na empresa para permitir escolha de peças em qualquer filial; somente owner/manager com escopo empresarial o editam. Membros de filial veem somente seu próprio vínculo; owner/manager empresarial consultam a equipe. O operador de caixa não tem permissão para entradas, ajustes ou baixas administrativas: a futura venda deverá passar pelo contrato de reserva/PDV. Um mesmo usuário pode ter associações diferentes em várias empresas, sempre verificadas no banco.

`products.category` e `products.image_paths` foram preservados como campos legados, somente leitura pela API. A migration migra os dados existentes para `categories`, `category_id` e `product_images`. O painel usa as tabelas normalizadas. As views públicas retornam categoria e imagens a partir dessas tabelas, sem depender de atualizar os campos legados. Produto publicado exige categoria; desativar categoria oculta produtos/variantes/imagens na leitura pública. A coleção tem publicação independente e produtos podem participar de várias coleções.

`private.has_company_role` consulta membros sem causar recursão na RLS. Ela e a implementação da movimentação têm `SECURITY DEFINER`, `search_path = ''`, nomes qualificados e execução limitada a `authenticated`. O schema `private` não é exposto pela Data API. A RPC pública é uma fachada `SECURITY INVOKER`; mesmo uma chamada direta à implementação verifica identidade e papel.

As views `storefront_companies`, `storefront_products`, `storefront_variants`, `storefront_categories`, `storefront_collections`, `storefront_product_collections` e `storefront_images` são a superfície pública de leitura. Elas projetam somente dados ativos/publicados com campos explícitos. A disponibilidade é um booleano, calculado apenas nos locais ativos habilitados para venda online e em filiais ativas. Não expõem saldo exato, locais, caixas, membros ou histórico. Imagem de variante exige que ela pertença ao mesmo produto e esteja ativa.

Essas views usam intencionalmente os privilégios do dono, com `security_barrier` e projeções explícitas, pois `anon` não tem acesso às tabelas internas. Não adicionar `select *`, funções arbitrárias ou colunas operacionais às projeções. A API local expõe apenas `public`; a configuração desabilita grants automáticos para novos objetos. Novas tabelas e funções devem receber grants e políticas por migration.

Credenciais administrativas (`SUPABASE_SECRET_KEY` e equivalentes legadas `service_role`) são exclusivas do servidor e podem contornar RLS quando possuem grants. Não usá-las para requisições normais do painel. O painel envia o JWT do usuário; o servidor administrativo não pode aceitar `company_id` arbitrário sem autorização própria. Nesta entrega não existe cliente privilegiado nem credencial real configurada.

## Movimentação de estoque

RPC `public.record_stock_movement`:

| Parâmetro | Significado |
| --- | --- |
| `p_company_id` | Empresa autorizada do usuário |
| `p_variant_id`, `p_stock_location_id` | Variante e local da mesma empresa, ativos |
| `p_kind` | `receipt` (entrada positiva), `adjustment` (delta positivo ou negativo), `issue` (baixa negativa) |
| `p_quantity_delta` | Inteiro não zero; ajuste é **delta**, não saldo final |
| `p_reason` | Motivo obrigatório, entre 3 e 500 caracteres |
| `p_request_id` | UUID novo por operação lógica; repetir o mesmo UUID/conteúdo/autor retorna o registro anterior |

Retorna a movimentação com seu ID, autor, data do servidor e saldos antes/depois. Reutilizar o UUID com outro conteúdo ou autor gera erro. Preços não participam dessa rotina.

Cada chamada é uma transação: valida permissão, serializa a chave de idempotência, cria o saldo inicial se necessário, bloqueia a linha com `FOR UPDATE`, calcula o físico e grava saldo + histórico. Falhar na gravação do histórico reverte também o saldo. `physical >= reserved >= 0` é imposto tanto pela função quanto por constraints; `available` é sempre `physical - reserved`. A rotina também impede estouro do inteiro. Não há gravações diretas em saldo/histórico por `authenticated`.

Exemplo no SQL de teste, **somente depois de assumir a identidade local autorizada**:

```sql
select public.record_stock_movement(
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  'a5000000-0000-4000-8000-000000000001',
  'a2000000-0000-4000-8000-000000000001',
  'adjustment', 2, 'Conferência de estoque', gen_random_uuid()
);
```

O navegador futuro chama `.rpc('record_stock_movement', parametros)` com sessão Auth; não recebe permissão para definir claims. Os `SET ROLE`/claims dos testes são exclusivos da conexão administrativa local. SQLSTATE: `42501` sem permissão, `23503` vínculo inválido, `23514` saldo insuficiente, `22023` parâmetros/idempotência inválidos. Não transformar erro de autorização em sucesso silencioso. Correções de histórico exigem nova movimentação compensatória, com novo UUID e motivo; não editar a anterior.

## Contrato para futuras reservas (ainda não implementadas)

O campo `reserved` já existe e começa em zero. Não há endpoint para alterá-lo, nem reserva ao colocar um produto na sacola. Antes de implementar checkout/PDV:

1. Criar reservas e itens com `company_id`, variante, local, quantidade, canal (`checkout`/`pos`), autor, expiração, estado e chave de idempotência. Todos os vínculos devem continuar usando FKs compostas. Histórico de eventos de reserva deve ser separado das alterações físicas.
2. Reservar todos os itens na mesma transação, bloqueando saldos em ordem determinística (empresa/local/variante). Só aumentar `reserved` se `available >= quantidade`. Nunca validar em um SELECT separado de uma gravação sem bloqueio.
3. Confirmar uma venda uma única vez: diminuir `reserved` e `physical` juntos e gravar baixa física + evento de confirmação + pedido na mesma transação. A RPC atual de baixa **não** conclui reservas; ela só consome o disponível e deve continuar bloqueando o uso de unidades reservadas.
4. Cancelar/expirar uma reserva uma única vez: liberar apenas o reservado; físico permanece igual. Repetições e callbacks fora de ordem não podem liberar ou baixar duas vezes.
5. Checkout e PDV devem usar o mesmo contrato, explicitando local/filial. Caixa identifica a filial, mas ainda não escolhe local automaticamente. Antes de habilitar vendas, definir o vínculo caixa/local e a estratégia de expedição/retirada.
6. Usar uma identidade administrativa controlada para expiração automática, com autorização e autoria próprias. Não aceitar autor arbitrário do navegador. Não manter uma transação de banco aberta enquanto aguarda gateway/maquininha; integrar confirmação por idempotência e eventos/outbox.

Testes de disputa da última unidade, múltiplas conexões, cancelamento e callbacks são obrigatórios na etapa de reservas. Não estão implementados nem validados aqui. O teste embutido usa uma única conexão; verifica regras SQL, mas não prova concorrência entre sessões.

## Dados de desenvolvimento

Duas empresas: Casa Lume (`aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa`) e Linha Violeta (`bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb`). A Casa Lume tem Centro e Norte, com locais separados (`a200…001` e `a200…002`); os dois caixas ficam na Centro. A Linha Violeta tem Jardins e seu próprio local. Os IDs completos estão no seed e são estáveis; categorias/imagens usam IDs determinísticos para o backfill e o seed coincidirem.

Saldos: Aurora Areia/P (`a500…001`) tem 10 unidades na Centro e 3 na Norte; Terracota/M (`a500…002`) tem 7 na Centro; Areia/M (`a500…004`) tem **1 unidade disponível** na Centro; Areia/G (`a500…003`) tem zero. Órbita Lilás/P tem 6 em Jardins e Lilás/G tem zero. O seed inicializa linhas zeradas sem registrar uma entrada física fictícia de zero. Reaplicar o seed não redefine saldos existentes. A Norte não atende o online nesta demonstração. Há duas categorias, duas coleções, quatro imagens e um produto em rascunho.

Identidades do seed (`@example.test`, sem senha e sem login preparado):

| ID (prefixo) | Papel | Empresa |
| --- | --- | --- |
| `11111111-…` | owner | Casa Lume |
| `22222222-…` | owner | Linha Violeta |
| `33333333-…` | viewer | Casa Lume |
| `44444444-…` | stock_operator | Casa Lume |
| `55555555-…` | manager inativo | Casa Lume |
| `66666666-…` | manager com escopo de filial | Casa Lume / Centro |
| `77777777-…` | sales (operador de caixa) | Casa Lume / Centro |

O seed insere identidades no Auth local para suportar FKs e simulação SQL, sem criar senhas ou sessões. As entradas são realizadas pela própria RPC com IDs de requisição fixos, para que reaplicar o seed não duplique estoque. Não aplicar seed em ambiente real.

## Arquivos e validação

- `supabase/migrations/20261221000100_foundation.sql`: modelo, constraints, grants, RLS e imutabilidade do histórico.
- `supabase/migrations/20261221000200_stock_rpc_and_storefront.sql`: transação de estoque e projeções públicas.
- `supabase/migrations/20261222000100_catalog_and_branch_access.sql`: catálogo normalizado, migração dos campos legados, atribuições de filial, autorização de estoque por local e novas projeções públicas. As migrations anteriores não foram reescritas.
- `supabase/seed.sql`: fixtures locais; não faz parte das migrations de produção.
- `supabase/tests/foundation.sql`: assertions reais de SQL com `ROLE authenticated`/`anon` e duas identidades, terminando em rollback.
- `supabase/tests/catalog_branches.sql`: constraints de categorias/coleções/imagens/atribuições, isolamento de filiais, operador de caixa e última unidade. Também termina em rollback.
- `tests/database.test.mjs`: aplica as migrations sem alterações e repete o seed em Postgres WASM descartável (PGlite); o contrato mínimo de Auth é simulado por `tests/helpers/auth-bootstrap.sql`. Nunca aplicar esse bootstrap em Supabase.

O teste embutido verifica RLS, grants, FKs, SKU, autoria, entradas/ajustes/baixas, idempotência, físico/reservado/disponível, rejeição de saldo negativo, rollback com falha induzida no histórico, membro inativo, leitor sem escrita e projeções anônimas sem dados operacionais. Ele não cria serviços, não usa credenciais e não integra as vitrines ao banco.

Validação adicional com Docker ativo: migration aditiva e seed aplicados no Supabase local sem reset; ambos os arquivos SQL aprovados. `scripts/check-supabase-api.mjs` cria quatro identidades descartáveis no Auth, autentica por senha e testa RLS via JWT/PostgREST, edição própria, bloqueio de empresa alheia e de filial não atribuída, restrição do caixa, ajuste negativo sem efeitos parciais e projeções públicas. Nenhuma operação verificada usa service_role; essa credencial serve somente ao preparo/limpeza das identidades. O produto é restaurado e os usuários temporários são removidos ao final. Chaves e senhas ficam apenas na memória do processo de teste. A API local usa 55321, o banco 55322 e o Studio 55323 para não conflitar com outro projeto Docker existente.

Ainda não validados: concorrência entre conexões. O roteiro para repetir os testes está no README. Referências: [RLS no Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security), [funções e privilégios](https://supabase.com/docs/guides/database/functions), [PGlite](https://pglite.dev/docs/about).
