# Kardlottgeek (KLG) · Loja + Precificação MakerWorld

Plataforma da Kardlottgeek (KLG) para apresentar produtos de impressão 3D e encaminhar compras à Shopee: catálogo público unificado (produtos próprios e afiliados), catálogo por categorias, preços, estoque auditável, fotos e vídeos em R2, artigos de blog com páginas indexáveis, redes sociais e calculadora MakerWorld/marketplaces.

**Status:** MVP de loja, precificação e gestão comercial em evolução diretamente na `main`. Já há cadastro de clientes e tarefas, contexto de negócio e chat com Ollama local. O assistente pode preparar uma tarefa e só a cria após confirmação explícita no painel. Falta configurar Cloudflare Pages, D1, R2, Cloudflare Access, inserir suas fotos reais e confirmar a licença dos modelos comerciais. A loja **não** cria pagamentos, não recebe pedidos diretamente e não sincroniza pedidos da Shopee automaticamente. O painel permite cadastrar as vendas reais manualmente e desconta o estoque com trilha de auditoria.

## Segurança e direitos

O repositório é público: não coloque credenciais nele. As rotas `/api/admin/*` verificam JWT do Cloudflare Access (assinatura RS256/JWKS, audience, issuer, exp e e-mail autorizado). O dashboard `/admin/*` também deve ser protegido com política no Cloudflare Access. A verificação server-side permanece obrigatória mesmo com o painel protegido. Para testar localmente há um token separado, que só funciona em `localhost` e com `LOCAL_DEV=true`; jamais configure isso em produção.

Um link do MakerWorld **não concede licença comercial**. O importador tenta consultar metadados públicos; caso a API não responda, preenche o título pelo slug. Nunca inventa peso, tempo ou autorização. Produtos importados ficam em rascunho. A publicação exige fotos próprias e licença `approved` com comprovante (ou `own_design` sem modelo de terceiro). Decorações de LED são **somente para velas elétricas**; não use chama real com PETG/PLA.

## Plano de evolução\n\nConsulte [`ROADMAP_DESIGN_E_COMERCIAL.md`](./ROADMAP_DESIGN_E_COMERCIAL.md) para o planejamento vivo de design, loja, produtos, blog, mascote, campanhas, painel e qualidade.\n\n## Testes sem dependências

```bash
npm ci
npm run check
npm test
npm run build
```

O gerenciador padrão do projeto é o **npm** (Node 22+), com `package-lock.json` versionado para instalação reproduzível.

## Arquitetura de hospedagem (decisão)

**Produção permanece em Cloudflare Pages + Pages Functions + D1 + R2.** O GitHub é o repositório de código e pode executar CI/CD; GitHub Pages não substitui Cloudflare Pages neste projeto. GitHub Pages hospeda somente arquivos estáticos e não executa `functions/`, não fornece bindings D1/R2 nem autenticação server-side do Cloudflare Access. Uma publicação estática isolada perderia cadastro persistente, admin, vendas e API.

Se no futuro o frontend for hospedado no GitHub Pages, será obrigatório manter uma API independente na Cloudflare (ou outro backend), configurar CORS para o domínio `github.io`, e apontar o cliente para essa API. **Não publicar o painel administrativo como site estático público sem autenticação backend.**

## Cloudflare Pages

Produção atual: https://kardlgeek.pages.dev — o repositório GitHub está vinculado ao Cloudflare Pages; merge na `main` publica em produção e branch gera preview. Configure `SITE_URL=https://kardlgeek.pages.dev` nas variáveis do Pages para canonical/OG/sitemap.

1. Conecte `kardecallan566/KardecPrecificacao` via integração Git (não use Direct Upload para Pages Functions). Configure `npm run build` como comando e `dist` como diretório (o build também roda com `pnpm run build`, mas não declare `packageManager` no package.json, senão o pnpm recusa). O projeto usa npm, com `package-lock.json` versionado.
2. Crie o D1 `zynutz-3d-db` e o bucket R2 `zynutz-3d-media`. No painel Pages > Settings > Bindings, associe `DB` (D1) e `MEDIA` (R2). O exemplo `wrangler.toml.example` contém a estrutura caso prefira Wrangler. Não salve o ID real diretamente em arquivo público se não quiser expô-lo.
3. Instale Wrangler localmente (`npm install`) e execute `npx wrangler d1 migrations apply zynutz-3d-db --remote` usando sua configuração `wrangler.toml` já preenchida. **Aplique todas as migrations 0001 a 0008**, para criar estoque, histórico de orçamentos e vendas, clientes/tarefas, catálogo unificado próprio/afiliado (`0006`) e as regras de publicação por tipo de produto (`0007`). Sem a `0006`/`0007`, cadastrar ou editar produto falha porque o código já grava os campos de afiliado. Para criar o banco local, use `--local`.
4. Crie um aplicativo **Cloudflare Access** (self-hosted) com política restrita ao seu e-mail para `/admin/*` e `/api/admin/*` (ambos são obrigatórios; não proteja apenas a API ou apenas a página). A regra deve exigir login, sem política Allow pública/Everyone. Proteja também o domínio de Preview se ele estiver habilitado. O JavaScript do painel bloqueia a interface até `/api/admin/me` validar a sessão, mas a barreira real é o Access + validação server-side. No Pages > Variables and Secrets, configure `CF_ACCESS_TEAM_DOMAIN` (ex.: `minha-equipe.cloudflareaccess.com`), `CF_ACCESS_AUD` (AUD do app Access) e `ADMIN_EMAIL`.
5. Publique; depois acesse `/admin/` para configurar a marca, redes sociais, custos e cadastrar produtos. Imagens e vídeos são armazenados no R2 privado e disponibilizados por `/media/` somente via chave aleatória. Vídeos limitados a 20 MB nesta versão.
6. Verifique a autorização comercial, o custo da vela LED, o consumo real no Bambu Studio, fotografias próprias e o link específico da Shopee antes de publicar o produto em destaque.

### Desenvolvimento local

```bash
npm install
cp wrangler.toml.example wrangler.toml
# Substitua os IDs pelo D1 e R2 reais (ou configure o desenvolvimento local pelo Wrangler).
npx wrangler d1 migrations apply zynutz-3d-db --local
# crie .dev.vars com LOCAL_DEV=true e LOCAL_DEV_TOKEN=<TOKEN_FORTE_LOCAL>
npm run dev
```

O frontend abrirá em `/` e o painel em `/admin/`. Ao testar localmente, digite o token no formulário de autenticação. Sem D1, a página pública exibe aviso de configuração em vez de dados inventados.

## Precificação

O importador lê ID e título pelo link e tenta consultar os metadados de peso e duração **do perfil selecionado**, quando acessíveis. A API do MakerWorld não é pública e estável; para o preço final, confirme os valores no Bambu Studio. O usuário informa peso e duração **reais do lote** (em horas decimais), unidades vendáveis, minutos de preparação, material, insumos extras (LED, parafuso, cola), desperdício, falhas, potência média, energia, desgaste da máquina, embalagem, mão de obra, publicidade por venda, comissão percentual, taxa fixa, impostos e margem-alvo.

- Custo unitário: filamento + energia + reserva de falha + depreciação/hora + trabalho/hora + embalagem + extras + publicidade.
- Preço de equilíbrio = `(custos + tarifa fixa) / (1 - comissão - impostos)`.
- Preço-alvo = `(custos + tarifa fixa) / (1 - comissão - impostos - margem desejada)`.
- Os campos são editáveis: comissão e taxa fixa **são hipóteses**, não uma garantia de regras atuais da Shopee. Confira a tabela aplicável a cada faixa de preço e condição da sua conta.

## Estrutura

- `index.html`, `assets/`: vitrine responsiva da Kardlottgeek e cliente JS sem dependências de build.
- `admin/`: cadastro, edição, publicação e arquivamento de produtos; estoque, mídia, blog, redes, histórico de orçamentos e painel de vendas.
- `functions/api/`: endpoints públicos e CRUD autenticado.
- `functions/produto/[slug].js`, `functions/blog/[slug].js`: renderização HTML no servidor para SEO.
- `server/`: motor de precificação compartilhado, autorização JWT e importação segura de links.
- `migrations/`: tabelas de produtos, estoque, artigos, configurações, pedidos registrados, orçamentos, clientes e tarefas.
- `tests/`: validação do preço, lotes, links, autorização comercial e teste de integração SQL completo (D1 compatível com SQLite).

## Próximos checkpoints

- CP01: testar integração real MakerWorld em ambiente Cloudflare e substituir automação por importação manual quando bloqueada.
- CP02: cadastrar produtos e fotografias reais da loja e validar o estoque inicial.
- CP03: **Concluído em MVP:** registro manual de vendas, custo unitário congelado, baixa automática de estoque, receita, taxas, custos e contribuição, exportação CSV. **Pendente:** importação automática de relatórios antigos da Shopee, devoluções e conciliação bancária.
- CP04: integração autenticada com a Shopee somente se houver API e permissões disponíveis; reconciliar pedidos idempotentes. O lançamento manual usa o nº do pedido + produto para bloquear duplicações.
- CP05: posts programados em redes, cupons e campanhas; nunca fazer post sem conexão autorizada.\n- CP06: expandir ferramentas de consulta da IA (estoque, vendas e tarefas), sempre com escopo limitado e validação.\n- CP07: evoluir pedidos, clientes e tarefas; depois avaliar conectores oficiais Shopee/Mercado Livre e OLX.

### Assistente local — CP02/CP03\n\nO painel **Assistente IA** conecta o navegador ao Ollama instalado no seu computador (`http://127.0.0.1:11434` por padrão). Se o painel estiver em outro endereço, configure `OLLAMA_ORIGINS` no Windows para permitir essa origem e reinicie o Ollama. Não exponha a porta 11434 à internet; a conexão é direta do navegador ao computador, não passa pelo Worker Cloudflare.\n\nO contexto enviado inclui produtos ativos, estoque baixo, tarefas abertas, vendas agregadas (total e últimos 30 dias) e distribuição por canal. CP03 adiciona a preparação de criação de tarefa: o modelo retorna uma proposta estruturada, exibida para revisão; somente o clique em **Confirmar criação** grava via API autenticada. Cancelar ou simplesmente conversar não cria nada. O modelo não recebe SQL, execução de comandos ou permissão genérica de escrita.\n\nPara validar localmente, conecte o Ollama, selecione um modelo instalado, pergunte algo sobre o negócio e depois peça explicitamente uma tarefa. Revise título, descrição, prioridade e prazo antes de confirmar. A execução local do Ollama ainda depende do ambiente do usuário; os testes CI validam o código, não a disponibilidade do modelo ou a configuração CORS da máquina.\n\n## Como usar o painel no dia a dia

1. Acesse `/admin/` com o Cloudflare Access. Em **Redes sociais & custos**, confirme o custo atual do PETG, energia, reserva da máquina, mão de obra, comissão, taxa fixa e margem. As taxas são premissas configuráveis e podem mudar conforme o programa Shopee e a faixa de preço.
2. Em **Precificação**, cole o link MakerWorld. O importador pode sugerir título, autor e, quando disponíveis para o perfil indicado, peso e duração. **Não baixe nem publique a arte do criador sem permissão.** Confira os números no Bambu Studio, acrescente componentes de LED, embalagens, perdas e frete sob responsabilidade da loja, e calcule.
3. Clique em **Salvar orçamento** para preservar premissas e custos ou em **Cadastrar com este preço**. O formulário do produto recebe os dados da impressão convertidos para **por unidade vendável**, a origem, preço e as premissas. Informe a licença comercial documentada e faça upload das suas fotos ao R2 antes de publicar.
4. Em **Produtos**, edite descrição, imagens, vídeos, categoria, destaque, URL do anúncio Shopee, preço, estoque e status. Em **Estoque**, registre produção e ajustes manuais; movimentações permanecem no histórico.
5. Em **Vendas e lucro**, registre apenas pedidos confirmados. Para pedidos com vários produtos, crie uma linha por produto, repetindo o número do pedido. Informe receita *dessa linha*, taxas e frete distribuídos por linha; o custo de produção é congelado na transação, e o estoque é atualizado. Os lançamentos aparecem no painel e podem ser exportados em CSV.
6. Em **Blog**, publique artigos originais, com uma foto própria de capa enviada ao R2. Em **Configurações**, cadastre links de redes sociais e WhatsApp; não há publicação automática nesses serviços.

### Gestão comercial — CP01\n\nA migration `0004_customers_tasks.sql` adiciona cadastro de clientes (arquivamento lógico) e tarefas (prioridade, prazo e status), sem alterar os registros existentes de produtos, vendas, orçamentos ou estoque. O painel administrativo passa a exibir as áreas **Clientes**, **Tarefas** e **Assistente IA**. O contexto da IA é, nesta etapa, somente leitura e reúne produtos ativos, tarefas abertas e indicadores agregados de vendas. A conexão efetiva ao Ollama e a execução de ferramentas pela IA ainda serão implementadas em checkpoint posterior; nenhuma chamada a modelo é feita nesta versão.\n\nSe o D1 remoto já estiver em uso, faça backup antes e aplique a nova migration: `npx wrangler d1 migrations apply zynutz-3d-db --remote`. No ambiente local, use `--local`. Rode `npm test` e `npm run build` antes de publicar.\n\n### Limites operacionais e próximos passos

- O site funciona em código e em testes com SQLite de memória. Para operar online ainda é necessário conectar **seus** D1/R2 e Cloudflare Access, aplicar as migrações, informar suas fotos e conferir permissões de comercialização. Não há checkout nem pagamentos no site: os botões de compra encaminham à Shopee.
- A área de vendas é um controle gerencial de contribuição, **não** substitui o extrato da Shopee ou a contabilidade; pedidos devolvidos/cancelados devem ser conciliados antes de lançar como pedidos concluídos. A importação automática de relatórios, edição/estorno de pedidos e sincronização via API dependem de checkpoints futuros.
- Não cole tokens, cookies, senhas da Shopee, credenciais do MakerWorld ou imagens não autorizadas nos campos públicos.

## Segurança — revisão de outubro de 2026

Consulte [SECURITY_REVIEW.md](SECURITY_REVIEW.md) para a auditoria de endpoints, JWT Cloudflare Access, formulários, uploads R2 e integridade do D1. Os testes automatizados incluem casos de CSRF, JWT adulterado, payload excessivo, concorrência, imagens inválidas e constraints da base.

**Obrigatório antes da publicação:** aplicar todas as migrations em ordem, incluindo `migrations/0003_security.sql`, `migrations/0004_customers_tasks.sql`, `migrations/0005_kardlottgeek_brand.sql`, `migrations/0006_unified_product_catalog.sql` e `migrations/0007_affiliate_publication_rules.sql` (esta separa os triggers de publicação: produto próprio exige preço, foto e licença; afiliado exige foto, URL de compra e aviso de afiliado, sem preço/licença próprios) e `migrations/0008_marketplace_import.sql` (origem externa/SKU para importar sem duplicar), fazer backup do D1, restringir com Access `/admin/*` e `/api/admin/*` em produção e preview, manter `LOCAL_DEV` desligado, configurar limites de requisições no WAF e usar secrets no Pages. Todos os POST/PUT/DELETE do painel exigem `X-Zynutz-Admin: 1`, `Origin` coerente quando presente e tipos de conteúdo adequados.

O arquivo `_headers` só protege arquivos estáticos no Pages; as páginas HTML dinâmicas agora recebem CSP, X-Frame-Options e demais cabeçalhos diretamente da Function. **Mídias carregadas em R2 são acessíveis a quem possuir o link aleatório**, incluindo fotos de produtos ainda em rascunho; não envie dados pessoais ou fotografias confidenciais.


## Próxima evolução: Commerce + Analytics

O planejamento da evolução da página de produto, dashboard avançado, heatmap, analytics com privacidade, segurança e integração logística está em [ROADMAP_COMMERCE_ANALYTICS.md](ROADMAP_COMMERCE_ANALYTICS.md). A hospedagem Cloudflare Pages segue como arquitetura funcional; GitHub Pages não executa Functions/D1/R2 e exigiria backend separado.

## Importação Mercado Livre / Shopee

No painel, **Importar produtos** aceita CSV exportado dos Seller Centers (salve a planilha como CSV) ou lista de links de anúncios. Colunas reconhecidas: `nome`, `preco`, `estoque`, `sku`, `id`, `url`, `imagem`, `descricao`, `categoria` (separador `;` ou `,`). A prévia mostra criar/atualizar/erro antes de gravar; tudo entra como **rascunho** para revisão de foto, preço e licença. Reimportar atualiza preço/estoque pela chave fonte+ID externo, sem duplicar. Não há scraping: sincronização automática via API oficial do Mercado Livre (OAuth do vendedor) é a próxima fase; a API da Shopee depende de elegibilidade (CNPJ/MEI e pedido recente) e teste de whitelist de IP.
