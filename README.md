# Moda Commerce

Plataforma de e-commerce white label para empresas de moda com lojas físicas. Uma mesma aplicação atenderá várias empresas, cada uma com sua identidade e seus dados isolados.

A visão do produto inclui vitrine, catálogo por cor e tamanho, checkout online, painel da equipe, filiais, locais de estoque e PDV pelo navegador no computador. A integração com maquininha será futura; no desenvolvimento do PDV, os pagamentos serão simulados.

## Implementado nesta etapa

- Next.js com App Router, TypeScript, Tailwind CSS, ESLint e npm, diretamente nesta pasta.
- Página inicial em português com acesso às vitrines Casa Lume e Linha Violeta.
- Homes distintas: Casa Lume editorial, natural e terrosa; Linha Violeta gráfica, lilás e ameixa.
- Catálogos, páginas de produto e sacolas com componentes compartilhados. Filtro por categoria, preços em reais, duas ilustrações por produto, cores e tamanhos com esgotados desabilitados.
- Quantidade, remoção e subtotal em centavos inteiros; persistência em `localStorage` com chave separada por loja.
- Página 404 para loja/produto inexistente e produto acessado na loja errada. Navegação com foco visível, campos nativos e atalho para pular ao conteúdo.
- Metadados e idioma pt-BR, documentação e regras para próximos agentes em AGENTS.md.
- Arquivos locais de ambiente e credenciais comuns excluídos do Git.

As vitrines usam o catálogo publicado no Supabase local. O painel permite editar as duas marcas com Supabase Auth. Não há reserva, checkout, PDV ou cobrança. Os dados são fictícios.

## Acesso e teste das vitrines

Com o ambiente configurado, abra [login](http://localhost:3000/login). No VS Code, abra `.local/panel-access.json` com Ctrl+P. Copie o e-mail e a senha da primeira conta de teste, selecione Casa Lume e carregue as filiais. A primeira conta administra as duas marcas. As outras duas simulam gerente e operador de caixa da Centro. Nunca compartilhe esse arquivo.

O painel inclui `/painel`, `/painel/selecionar`, `/painel/catalogo`, `/painel/catalogo/novo`, `/painel/catalogo/[id]`, `/painel/categorias`, `/painel/variantes`, `/painel/estoque`, `/painel/identidade`, `/painel/identidade/preview` e `/painel/filiais`. Use Sair para encerrar a sessão. Somente administrador ou gerente com acesso à empresa inteira edita o catálogo e a identidade. O servidor revalida usuário, vínculos e contexto antes de gravar. O Storage privado aceita JPEG, PNG e WebP até 5 MB por arquivo.

### Roteiro manual no banco de demonstração

1. Em [Catálogo do painel](http://localhost:3000/painel/catalogo), abra o Vestido Aurora. Anote o preço. Desmarque a publicação, salve e recarregue a [página da peça](http://localhost:3000/loja/casa-lume/produto/vestido-aurora). Espere 404. Publique novamente e confira no [catálogo da Casa Lume](http://localhost:3000/loja/casa-lume/catalogo).
2. Com a sacola vazia, selecione Areia e M e adicione uma unidade. G aparece esgotado. Abra a [sacola](http://localhost:3000/loja/casa-lume/sacola). O subtotal inicial é R$ 289,90. Se pedir duas unidades M, a seleção sai do subtotal. Volte a uma unidade.
3. Em outra aba, salve R$ 299,90 no painel. Volte à sacola e clique em **Revisar sacola**. Confira os dois preços, o novo subtotal e a opção de aceitar o novo valor. Oculte novamente a peça e confira que o aviso de retirada permite remover o item. Restaure a publicação e o valor original.
4. Na [Linha Violeta](http://localhost:3000/loja/linha-violeta/produto/top-orbita), adicione Lilás/P. Confira R$ 129,90 na [outra sacola](http://localhost:3000/loja/linha-violeta/sacola) e recarregue ambas. O vestido não deve aparecer na Linha Violeta.
5. Para uma peça nova, crie o produto com categoria ativa, salve a variante ativa e registre uma entrada em Estoque Centro. Publique, recarregue o catálogo e filtre pela categoria. Para aparecer em uma coleção em destaque, associe a peça à coleção publicada.

A revisão usa `POST /loja/[slug]/sacola/revisar` ao abrir, recuperar foco, mudar quantidades ou clicar no botão. Até 100 opções distintas e 10 unidades por opção. Um único local online deve suprir cada linha. O preço anterior serve apenas ao aviso. A soma usa os centavos atuais do banco e exclui linhas que não podem ser atendidas. Não existe reserva nesta fase.

## Fundação Supabase/Postgres

O modelo inclui empresas, membros/papéis ligados ao Supabase Auth, atribuições por filial, filiais, locais de estoque, caixas, categorias, coleções, produtos, variantes com SKU por empresa, imagens, saldos e histórico de movimentações. FKs compostas impedem vínculos entre empresas; RLS e grants controlam leitura e escrita pela identidade e filial do membro. A autorização de estoque é executada no servidor Postgres pela RPC; não depende de filtros no navegador.

O estoque distingue físico, reservado e disponível. Entradas, ajustes e baixas passam por uma RPC transacional, com motivo, autoria, idempotência e bloqueio de saldo negativo. Views públicas expõem somente catálogo publicado e disponibilidade booleana. Reservas de checkout/PDV ainda não estão implementadas.

Leia [docs/database.md](docs/database.md) para modelo, permissões, parâmetros da RPC e contrato das futuras reservas. As seis migrations estão em `supabase/migrations/`; as duas primeiras foram preservadas e a terceira evolui o banco sem recriá-lo.

O seed cria duas empresas, sete identidades estáveis, categorias/coleções/imagens e 36 variantes. Na Casa Lume há filiais Centro e Norte, cada uma com seu local; os dois caixas ficam na Centro. O Vestido Aurora Areia/P tem 10 unidades na Centro e 3 na Norte, em saldos separados. Areia/M tem exatamente **1 unidade disponível**; Areia/G e Top Órbita Lilás/G têm saldo zero. A Norte não fornece estoque ao catálogo online nesta demonstração.

Papéis iniciais: `owner` é administrador da empresa; `manager` é gerente (empresa inteira ou filiais atribuídas); `sales` é operador de caixa e exige atribuição de filial. O caixa pode consultar sua filial e catálogo, mas ainda não vende nem faz ajustes. `stock_operator` e `viewer` foram preservados. Gerente de filial movimenta estoque somente nos locais atribuídos; não altera preços globais nem se concede acesso a outra filial.

### Configurar no Windows, somente local

O CLI Supabase está instalado nas dependências de desenvolvimento e a configuração local já foi gerada. Não precisa instalar CLI global nem criar um projeto pago.

1. Abra **Docker Desktop** e aguarde o mecanismo Linux ficar ativo. Se precisar instalar, use [Docker Desktop para Windows](https://docs.docker.com/desktop/setup/install/windows-install/) e siga as instruções de WSL 2 do instalador. Verifique no terminal:

```powershell
docker info
npx.cmd supabase --version
```

2. Dentro desta pasta, instale as dependências e inicie o Supabase local. O primeiro início baixa imagens e pode demorar:

```powershell
npm.cmd ci
npm.cmd run db:start
```

3. Para atualizar o banco local existente **sem apagá-lo**, aplique migrations pendentes, reaplique o seed idempotente e teste:

```powershell
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run db:test:local
npm.cmd run db:test:api
npx.cmd supabase db lint --schema public,private --fail-on error
```

`db:migrate` aponta ao ambiente local por padrão; `db:seed` e os scripts SQL têm o container `supabase_db_moda-commerce` fixado. Não passe `--remote` nem vincule produção nesta etapa. O teste SQL termina com rollback e deve finalizar sem erro; qualquer assertion que falhe interrompe o comando. O seed não duplica entradas existentes nem zera saldos movimentados. Para recriar do zero, existe `npm.cmd run db:reset`, mas ele **apaga os dados locais deste projeto**; use somente quando forem descartáveis. Não foi necessário executar reset nesta atualização.

O Studio local estará em http://127.0.0.1:55323, a API em http://127.0.0.1:55321 e o aplicativo continua em http://localhost:3000. O banco usa a porta 55322. O projeto usa portas 5532x porque outro projeto Docker deste computador ocupa as portas padrão 5432x. Pare o Supabase com:

```powershell
npm.cmd run db:stop
```

A coleta opcional de logs/analytics está desativada localmente: o coletor Vector não conseguia acessar o endpoint Docker neste Windows e reiniciava. Banco, Auth, API e Studio continuam disponíveis; a visualização agregada de logs não faz parte desta configuração local.

Execute npm.cmd run setup:local para gerar .env.local com a URL e a chave pública do Supabase local e criar os acessos em .local/panel-access.json. Esses arquivos são ignorados pelo Git.

### Teste de banco sem Docker

```powershell
npm.cmd run test:db
```

Esse comando aplica as seis migrations reais e o seed duas vezes em Postgres embutido descartável (PGlite), simulando apenas o contrato mínimo de `auth.users`/`auth.uid()`. Executa os quatro arquivos de assertions de `supabase/tests/`, também usados por `db:test:local`. Não inicia Supabase nem cria arquivos de banco persistente.

Validação desta etapa: testes SQL em Postgres embutido executados, incluindo membro A lendo/editando A, bloqueio sobre B (e inverso), associação entre empresas rejeitada, ajuste negativo rejeitado, autoria, idempotência, rollback, variantes/SKU, papéis e catálogo público sem saldos exatos. Os testes das sacolas e as verificações Next.js continuam disponíveis.

**Validado no Supabase local em 22/12/2026:** a migration aditiva e o seed foram aplicados sem apagar o banco. Passaram os dois arquivos de assertions SQL e o teste de Auth/Data API. As operações de RLS usam `authenticated`, sem `BYPASSRLS`, e JWTs de quatro membros temporários (gerentes de A/B, gerente da Centro e caixa da Centro). A chave administrativa serve apenas à criação/limpeza das identidades, não às operações verificadas. Foram confirmados: escrita própria, bloqueio entre empresas, bloqueio entre filiais, FKs cruzadas rejeitadas, última unidade, esgotados, ajuste negativo sem saldo/histórico parcial, rollback quando falha o histórico, papéis e projeções públicas de catálogo. Os usuários temporários são removidos e o produto editado é restaurado ao terminar.

Para repetir o teste de integração, com Supabase local ativo:

```powershell
npm.cmd run db:test:api
```

Esse script é restrito à API local na porta 55321 e ao container `supabase_db_moda-commerce`. Usa chaves locais somente na memória do processo, cria usuários descartáveis pelo Auth e faz login; não exibe senhas ou tokens. `db:test:local` usa `psql` nesse container, executando cada arquivo SQL em uma sessão com rollback final. O comando `supabase db query --file` do CLI instalado não aceita arquivos com múltiplos comandos.

A concorrência entre conexões para reservas futuras permanece pendente. Os usuários do seed SQL são distintos das contas de login criadas por setup:local.

O [registro de validação de 22/12/2026](docs/validacao-2026-12-22.md) lista todos os arquivos alterados, comandos executados e resultados: 25 testes/grupos, lint, TypeScript, build, testes SQL/API e rotas aprovados. As sacolas também foram conferidas novamente no Chrome, separadas e persistentes após recarregar.

## Rotas da demonstração

| Página | Casa Lume | Linha Violeta |
| --- | --- | --- |
| Home | `/loja/casa-lume` | `/loja/linha-violeta` |
| Catálogo | `/loja/casa-lume/catalogo` | `/loja/linha-violeta/catalogo` |
| Produto de exemplo | `/loja/casa-lume/produto/vestido-aurora` | `/loja/linha-violeta/produto/top-orbita` |
| Sacola | `/loja/casa-lume/sacola` | `/loja/linha-violeta/sacola` |

`/` abre o Moda Commerce com links para as duas lojas. Casa Lume também tem `camisa-brisa` e `calca-horizonte`; Linha Violeta tem `saia-pulso` e `jaqueta-vertice`.

Para conferir 404, abra `/loja/inexistente`, `/loja/casa-lume/produto/inexistente` ou `/loja/casa-lume/produto/top-orbita`.

## Organização e imagens

- `data/brands.ts`: configurações de identidade, coleção e conteúdo das marcas.
- data/products.ts conserva exemplos usados apenas nos testes da sacola antiga. lib/storefront.ts consulta o catálogo publicado como visitante, inclusive quando há sessão administrativa.
- `components/store/`: catálogo, produto, sacola e navegação compartilhados.
- `app/loja/[slug]/store.css`: temas e layouts responsivos das lojas.
- lib/bag.ts fornece a chave e a formatação. lib/legacy-bag.ts converte identificadores da demonstração anterior. O servidor calcula o subtotal.
- `public/illustrations/`: placeholders SVG originais criados para o projeto; nenhum banco de imagens externo. Para regenerá-los: `node scripts/generate-placeholders.mjs`.

As ilustrações são conceituais, com frente e detalhe ampliado. Não representam fotos reais e não mudam ao selecionar a cor. As cores da variante aparecem no seletor e na sacola.

## Pré-requisitos no Windows

Node.js 24 LTS recomendado, npm e Git. O Next.js requer >=20.9; os testes com TypeScript nativo requerem Node >=22.6. Para conferir no terminal do VS Code:

```powershell
node --version
npm.cmd --version
git --version
```

Se faltarem, instale Node.js LTS em https://nodejs.org/ (inclui npm) e Git em https://git-scm.com/downloads/win. Depois reabra o VS Code e execute os comandos acima. O projeto foi preparado com Node 24.19.0 e npm 11.14.1. O Next.js 16 exige Node >=20.9.0.

## Instalar e iniciar

No terminal, dentro desta pasta:

```powershell
npm.cmd ci
npm.cmd run db:start
npm.cmd run db:migrate
npm.cmd run db:seed
npm.cmd run setup:local
npm.cmd run dev
```

Abra http://localhost:3000. Mantenha o terminal aberto; use Ctrl+C para parar. Se a porta estiver ocupada, consulte o endereço mostrado pelo Next.js. O servidor está limitado ao computador local.

No PowerShell, `npm.cmd` evita bloqueios de execução do arquivo `npm.ps1`. Os mesmos comandos podem ser usados com `npm` quando permitido.

## Verificações

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
```

Com o servidor local ligado, confira também os códigos HTTP e as imagens:

```powershell
npm.cmd run test:routes
npm.cmd run test:painel
npm.cmd run test:storage
```

test:routes confere 17 rotas e 12 imagens. Execute test:painel e test:storage somente na base local de demonstração, sem edições simultâneas. O primeiro usa HTTP, altera temporariamente preço e publicação do vestido, restaura os valores e remove as peças temporárias. Entradas e ajustes compensatórios permanecem no histórico. Os testes SQL de contagem pressupõem os dados iniciais.

Lint verifica regras do código; typecheck verifica os tipos TypeScript; build gera a aplicação de produção. O build não executa o lint automaticamente. Para testar a versão de produção local após o build:

```powershell
npm.cmd start
```

Pare o servidor de desenvolvimento antes para liberar a porta 3000. Os testes automatizados usam o executor nativo do Node, sem instalar uma biblioteca de testes.

## Conferência manual

Recomenda-se abrir ambas as lojas no celular real, percorrer home, catálogo, produto e sacola com Tab/Shift+Tab e leitor de tela, conferir conforto visual e foco. A navegação completa em todos os navegadores e dispositivos ainda não foi validada.

A persistência vale para a mesma origem: use sempre `http://localhost:3000` durante o teste. `127.0.0.1` e outras portas têm armazenamento separado. Limpar dados do navegador apaga as sacolas; se o armazenamento estiver bloqueado, será exibido um aviso e a persistência poderá não funcionar.

## Segurança e continuidade

As vitrines e o painel dependem do Supabase. Os testes embutidos dispensam credenciais. Nunca coloque senhas ou tokens no código, no README ou em arquivos públicos. `.env*`, chaves privadas e `.npmrc` são ignorados pelo Git; `.env.example` contém apenas nomes e valores vazios. Estados locais do Supabase também são ignorados.

Consulte AGENTS.md para as decisões do produto e o limite desta etapa. `package-lock.json` registra as versões instaladas e deve ser versionado.

O ESLint está na versão 9 porque os plugins usados pela configuração do Next.js instalada ainda declaram compatibilidade até essa versão. O npm informa que ela está fora de suporte; reavaliar a atualização junto com esses plugins em uma próxima manutenção.
