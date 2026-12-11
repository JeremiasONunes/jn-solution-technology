# JNunes Tech Solution

Duas aplicações num repositório só, servidas pelo mesmo build:

| | Caminho | O que é |
|---|---|---|
| **Site institucional** | `/` | Landing page pública, com o WhatsApp como canal de conversão |
| **Painel administrativo** | `/admin` | Sistema de gestão da assistência técnica: clientes, estoque, ordens de serviço, caixa e PDV |

As duas compartilham build, estilos e identidade visual, mas **não compartilham pacote**: quem visita o site nunca baixa o painel. A escolha acontece em [`src/main.jsx`](src/main.jsx), olhando o `pathname` antes de montar qualquer coisa.

## Stack

| Ferramenta | Uso |
|---|---|
| React 19 + Vite 8 | Aplicação e build (bundler rolldown) |
| Tailwind CSS v4 (`@tailwindcss/vite`) | Estilos, sem `tailwind.config.js` — tokens em CSS via `@theme` |
| React Router 7 | Rotas do painel (não é carregado no site) |
| Firebase 13 | Authentication e Cloud Firestore |
| Lucide React | Ícones |
| `@fontsource-variable/roboto` | Roboto hospedada no próprio site, sem pedido ao Google Fonts |
| `@vercel/speed-insights` | Métricas de visitante real — só na landing |
| Oxlint | Lint |

Sem TypeScript e sem biblioteca de animação.

## Executar localmente

Requer Node.js `^20.19.0 || >=22.12.0`.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # build de produção em dist/
npm run preview   # serve o build localmente
npm run lint      # oxlint
```

O site institucional funciona sem nenhuma configuração. **O painel não abre sem o Firebase** — veja abaixo.

## Configurar o Firebase

O painel depende de um projeto Firebase. Sem as variáveis de ambiente, `/admin/login` mostra quais faltam, em vez de um formulário que não levaria a lugar nenhum.

### No console, uma vez

1. **Criar o banco** — Firestore Database → Criar. Edição **Standard**, região **`southamerica-east1` (São Paulo)**, em **modo de produção**.
   A região e a edição são definidas uma única vez e **não mudam depois**. São Paulo importa porque o sistema guarda CPF, data de nascimento e endereço de clientes.
2. **Publicar as regras** — aba *Regras*, colar o conteúdo de [`firestore.rules`](firestore.rules).
3. **Ligar o login** — Authentication → provedor **E-mail/senha**. Deixe o login por link de e-mail desligado: o painel não implementa esse fluxo.
4. **Criar seu usuário** — Authentication → Users → Adicionar. Copie o **UID**.
5. **Liberar o acesso** — No Firestore, coleção `users`, **documento com o ID igual ao UID**, campos `name` e `role` (texto).

O passo 5 não é burocracia. Com e-mail/senha ligado, qualquer pessoa cria uma conta no projeto usando a chave de API, que é pública por natureza. Quem libera o painel é a existência de `users/{uid}` — um documento que nenhum cliente consegue escrever, só o console. Conta sem ele entra no Firebase e enxerga uma base vazia.

### Variáveis de ambiente

Copie [`.env.example`](.env.example) para `.env` e preencha com os valores do app web (Configurações do projeto → Seus aplicativos → Web).

```
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
```

Só essas quatro são obrigatórias. `STORAGE_BUCKET` e `MESSAGING_SENDER_ID` ficam no arquivo para quando entrarem upload e notificações.

**Essas variáveis não são segredo.** A chave de API do Firebase para web identifica o projeto e não autoriza nada: ela vai dentro do pacote que o navegador baixa, e não há como esconder. Quem protege os dados é o login somado ao `firestore.rules`. O `.env` fica fora do Git porque cada ambiente tem o seu — na Vercel os valores entram em *Settings → Environment Variables*.

O Vite só relê o `.env` quando o servidor é reiniciado.

## Estrutura

```text
public/
  404.html             página de erro estática, com CSS embutido
  site.webmanifest     instalação na tela inicial e splash do Android
  favicon.ico          16/32/48 num arquivo só
  favicon-48/96.png    ícone da aba
  apple-touch-icon.png 180px, fundo branco sólido — iOS ignora transparência
  icon-192/512.png     ícones do manifest
  icon-512-maskable    recuado para caber no recorte circular do Android
  jn-logo-mark-96.webp logo usada no header, no painel e na 404
  og-image.jpg  robots.txt  sitemap.xml

firestore.rules        regras de segurança do banco
firebase.json          aponta regras e índices, para deploy pela CLI
vercel.json            build, rewrites do /admin, cache e cabeçalhos

src/
  main.jsx             escolhe site ou painel pelo pathname
  PublicSite.jsx       site institucional
  AdminBoot.jsx        fronteira de carregamento sob demanda do painel
  AdminEntry.jsx       raiz do pacote separado do painel

  config/site.js       nome, WhatsApp, mensagens, navegação
  data/                serviços, cases, empresa, roteiro do chat
  sections/            Hero, Services, Cases, About, Benefits, Contact, Offers
  components/          header, rodapé, cards, chat de pré-atendimento
  styles/globals.css   tokens (@theme), base, impressão, reduced motion

  admin/
    AdminApp.jsx       rotas do painel
    auth/              AuthProvider, firebaseAuth, RequireAuth
    layout/            barra lateral, casca, navegação
    pages/             26 telas, uma pasta por módulo
    components/        formulários e blocos por módulo + ui/ compartilhada
    services/          regras de negócio e acesso a dados
    models/            vocabulário do domínio (status, categorias, formas de pagamento)
    data/              base de demonstração
    lib/               formatação (moeda, datas, documentos) e validação
    hooks/useAsync.js  carregando / erro / conteúdo
```

Para editar textos do site, prefira `config/` e `data/`; as seções só apresentam.

### Regerar os ícones

Todos os ícones saem de **`src/assets/images/jn-escudo-3d-560.webp`**, que é a fonte da logo. Ao trocar a logo, é esse arquivo que muda — e os sete ícones precisam ser regerados a partir dele, senão o site mostra a logo nova e o celular continua com a antiga.

A geração usa `sharp` (instalado com `--no-save`, porque é ferramenta de build e não dependência da aplicação; qualquer `npm install` o remove). Pontos que não são óbvios:

- **`apple-touch-icon.png` precisa de fundo sólido.** O iOS não respeita transparência e compõe sobre preto.
- **O ícone maskable recua mais** (62% contra 90%): o Android recorta num círculo e a área segura é só o centro.
- **`effort: 10` no PNG reduz ~75% do arquivo sem perda** — ele controla o esforço do codificador, não a qualidade.
- O `favicon.ico` é um contêiner de três PNGs (16, 32, 48) empacotados à mão; `sharp` não escreve `.ico`.

## O painel

| Módulo | O que faz |
|---|---|
| **Dashboard** | Indicadores de ordens, caixa e aniversariantes do mês |
| **Clientes** | Cadastro com CPF/CNPJ, contato e endereço; atalho de WhatsApp; aniversariantes |
| **Produtos** | Catálogo com preço, custo, estoque e histórico de movimentação; compra lançada como saída no caixa |
| **Serviços** | Catálogo de serviços prestados, com preço de referência |
| **Ordens de serviço** | Abertura, itens de produto e serviço, histórico de status, PDF em A4 para o cliente |
| **PDV** | Venda de balcão: baixa o estoque e lança a entrada no caixa num ato só |
| **Vendas** | Histórico de vendas, cancelamento com devolução ao estoque, comprovante |
| **Caixa** | Entradas e saídas, recebimento vinculado à ordem, a receber, relatório por período |
| **Configurações** | Dados da empresa (saem no PDF), preferências, exportar/importar backup |

Regra que atravessa o sistema: **venda de produto só entra pelo PDV.** A categoria "Venda de produto" é do sistema e o caixa recusa lançá-la à mão — senão o dinheiro apareceria sem a mercadoria sair do estoque.

## Decisões de arquitetura que vale conhecer

**O painel não é baixado por quem visita o site.** `main.jsx` lê o `pathname` e monta um ou outro. O painel inteiro, o React Router e o Firebase ficam atrás de um `lazy()` em [`AdminBoot.jsx`](src/AdminBoot.jsx).

**Um único ponto decide onde os dados moram.** As telas importam de [`services/db.js`](src/admin/services/db.js) e nunca do Firestore nem do localStorage. Existem dois adaptadores com o mesmo contrato: [`firestoreRepository.js`](src/admin/services/firestoreRepository.js) (produção) e [`repository.js`](src/admin/services/repository.js) (dublê, usado para testar a camada de serviços sem rede). Um método novo precisa nascer nos dois no mesmo commit, senão o painel quebra só na nuvem.

**O SDK do Firebase sai num pedaço próprio** ([`vite.config.js`](vite.config.js)). Não reduz bytes, mas separa o que muda do que não muda: publicar uma correção baixa só o código do painel, e os ~646 kB do SDK continuam valendo no cache.

**Datas sem fuso.** Datas de dia inteiro são strings `"AAAA-MM-DD"` comparadas como texto. Passar por `new Date(iso)` leria meia-noite UTC e mudaria o dia a oeste de Greenwich.

**Dinheiro em pt-BR.** `parseDecimal` aceita `1.234,56`, `1234,56` e `1234.56`.

## Segurança

O plano e o estado de cada etapa estão em [`PLANO-SEGURANCA.md`](PLANO-SEGURANCA.md). O que está no lugar:

- Autenticação no servidor (Firebase Auth); nenhuma senha no código.
- Acesso por lista: estar logado não libera nada, só a existência de `users/{uid}`, que ninguém escreve de fora do console do Firebase.
- **Papéis cobrados na regra.** `operador` faz o trabalho do dia; excluir, cancelar venda, lançar dinheiro à mão e mexer nas configurações é do dono. Documento de acesso sem `role` pode tudo, de propósito — restringir é escrever `role: "operador"` no documento da pessoa.
- **Regras validam o formato do que é gravado**, não só quem entra: campos obrigatórios, tipos, faixas (`stock >= 0`, `amount > 0`), conjuntos (`status`, `method`) e imutabilidade de `number`, `createdAt` e `openedAt`.
- **Autoria cobrada na regra.** Todo registro tem `createdBy` e `updatedBy`, e a regra exige que sejam o uid de quem grava. `history` das ordens e `stockLog` dos produtos também guardam quem.
- **Transações** no que move dinheiro e estoque: venda, baixa de estoque, recebimento e compra valem ou falham junto. Número de ordem e de venda vêm de um contador, não de `max + 1`.
- **Unicidade por reserva:** um documento em `uniques` por CPF, código de produto e nome de serviço tomado, com o id sendo o próprio valor — é o `create` do Firestore que recusa o segundo cadastro simultâneo.
- Cabeçalhos: CSP, HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy.
- Dados em São Paulo, pela LGPD.

O que **ainda não** está, e é importante saber:

- **Uma conta liberada pode gravar um documento válido que viola uma soma.** Um lançamento de R$ 50.000 numa ordem de R$ 99 é bem formado: valor positivo, forma de pagamento válida, tipos certos. A regra o aceita, porque recusá-lo exigiria somar os outros lançamentos daquela ordem, e regra valida um documento por vez. Esse invariante segue garantido pelo aplicativo, dentro das transações — o que protege contra erro, não contra intenção. Fechar o vão exige Cloud Functions, que exigem o plano Blaze.
- **Backup automático do Firestore** só no plano pago. A rotina é o export JSON do painel; ver abaixo.
- **A autoria está guardada e nenhuma tela mostra.** Exibir o nome exigiria afrouxar a leitura de `users/{uid}`, que hoje permite ler só o próprio documento.

## Backup e restauração

O painel exporta e importa JSON em **Configurações → Dados**. O arquivo traz as seis coleções e as configurações da empresa; o formato é versionado em `BACKUP_VERSION` e a importação recusa arquivo de versão mais nova.

**Rotina:** exportar uma vez por semana e guardar o arquivo fora da máquina. A importação substitui, não mistura.

### Ensaiar a restauração

Gerar arquivo não é estratégia de recuperação: **backup nunca restaurado é promessa.** No dia do problema você vai estar sob pressão e precisa saber se a volta leva vinte minutos ou um dia. Repetir o ensaio a cada mudança de `BACKUP_VERSION`.

Comece pelo ensaio local, contra o emulador — ele leva um minuto e falha na hora se o arquivo não voltar:

```powershell
$env:ENSAIO_BACKUP="C:/caminho/painel-jnunes-tech-2026-12-11.json"
npm run ensaio
```

O caminho vem por variável porque `npm run ensaio -- arquivo` o anexaria depois das aspas do `emulators:exec`, que o recusaria antes de chegar ao script. O arquivo nunca sai da máquina e o destino é sempre o emulador.

O ensaio confere o que não depende da nuvem: que o painel aceita o arquivo, que a importação passa pelas regras, que nada se perde no caminho — contagem por coleção, histórico de estoque, histórico de status, dados da empresa — e que o contador e as reservas de unicidade se reconstroem a partir do que entrou. Ele imprime o tempo da importação, que é o número da tabela abaixo.

Se ele passar, faça o ensaio na nuvem: só ele prova a volta com as regras publicadas e os índices de lá.

1. Exportar a base real.
2. Criar um projeto Firebase separado, de teste, com Authentication e Firestore. Criar `users/{uid}` à mão para a sua conta.
3. Apontar um `.env` local para esse projeto e importar o arquivo pelo painel.
4. Conferir um a um: clientes, produtos **com estoque e histórico de movimentação**, ordens **com histórico de status**, vendas, lançamentos de caixa e os dados da empresa.
5. Cadastrar um cliente e abrir uma ordem, para ver o contador e as reservas de unicidade se reconstruírem a partir da base importada.
6. Anotar abaixo quanto levou e o que precisou ser refeito à mão.

**Último ensaio:** _nunca executado._

| | |
|---|---|
| Data | — |
| Tempo até o painel utilizável | — |
| Refeito à mão | — |

O passo 5 existe porque o arquivo **não** carrega o contador nem as reservas: eles são reconstruídos a partir dos dados importados, no primeiro cadastro depois da troca. A importação esvazia `uniques` e a marca de migração justamente para isso — sem esse esvaziamento, reservas antigas prenderiam valores que ficaram livres e a unicidade sairia do ar em silêncio.

## Testes

`npm test` sobe o emulador do Firestore e do Authentication e roda a suíte inteira no Node.

```bash
npm test
```

São 206 verificações: regras (acesso, formato, papéis, autoria), transações e concorrência de verdade contra o emulador, e a camada de serviços ligada à implementação Firestore de produção — não ao adaptador local, onde todo teste de concorrência passa porque a transação executa na hora.

Precisa de **Java 17 ou mais novo** para o emulador. O `firebase-tools` está preso na série 13 porque a 15 exige Java 21.

No Windows o emulador sobrevive ao encerramento e segura a porta 8080; `pretest` libera antes de cada execução, e só mata processo cuja linha de comando cita o emulador.

Para rodar o painel contra o emulador em vez do projeto real, `VITE_FIREBASE_EMULATOR=1` no `.env`.

### Mexer no `firestore.rules`

Escrever o teste antes da regra. Regra publicada errada ou tranca o painel ou deixa passar sem avisar, e nos dois casos você só descobre em produção.

As regras são publicadas à parte do site:

```bash
npx firebase deploy --only firestore:rules --project jnunes-tech
```

**A ordem importa quando a regra passa a exigir algo novo do painel:** primeiro o deploy do site, depois o das regras. Ao contrário, o painel antigo grava sem o campo novo e toda gravação falha.

## Publicar na Vercel

1. Importe o repositório em **Add New → Project**. A Vercel detecta o Vite.
2. **Settings → Environment Variables:** as variáveis `VITE_FIREBASE_*`. Sem elas o painel publicado não abre.
3. Deploy.

O [`vercel.json`](vercel.json) já define:

- `rewrites` do `/admin` para a raiz, para o roteador do painel funcionar em recarregamento direto. O destino é `/` e não `/index.html` de propósito: com `cleanUrls`, `/index.html` responde 308 e o rewrite falharia.
- Cache imutável de um ano para `/assets` (nomes com hash).
- Cabeçalhos de segurança, incluindo a CSP.

### Conferir a CSP numa prévia antes de ir para produção

CSP apertada demais **passa no desenvolvimento e quebra em produção**: o Vite serve de outra origem e com outra política. As origens liberadas saíram do que o pacote construído realmente carrega — `firestore.googleapis.com`, `identitytoolkit.googleapis.com` e `securetoken.googleapis.com` para o Firebase, `viacep.com.br` para o endereço do cliente, `va.vercel-scripts.com` para o Speed Insights. Nada de `'unsafe-eval'`: as duas aparições de `eval` no pacote do Firebase são o nome de um método interno, não a função global.

Em cada publicação de prévia, com o console do navegador aberto, confira que não há violação de CSP em:

1. Carregar a home — fontes, ícones e o escudo 3D.
2. Entrar no painel pelo `/admin/login`.
3. Abrir uma lista que consulta o Firestore.
4. Cadastrar um cliente digitando o CEP (chama o ViaCEP).
5. Imprimir uma ordem de serviço e um comprovante de venda.

Violação aparece como `Refused to connect to … because it violates the following Content Security Policy directive`. O ajuste é a diretiva correspondente no [`vercel.json`](vercel.json).

O `public/404.html` é servido automaticamente nos caminhos que não existem. Ele tem o CSS embutido porque o arquivo do Tailwind tem hash no nome e muda a cada publicação — uma página fora do build não teria como apontar para ele.

## Domínio e Google

Domínio principal: **https://jnunestech.com.br** (sem www; o www redireciona).

O domínio aparece em quatro lugares: `canonical`, `og:url`/`og:image` e JSON-LD no [`index.html`](index.html), além de [`public/robots.txt`](public/robots.txt) e [`public/sitemap.xml`](public/sitemap.xml). Se mudar, atualize os quatro — um `canonical` apontando para domínio que não resolve faz o Google ignorar o site.

`robots.txt` bloqueia `/admin`.

**Google Search Console:** propriedade do tipo *Domínio*, verificação por TXT no DNS, enviar `sitemap.xml`. Ao publicar mudanças relevantes de conteúdo, atualize o `<lastmod>`.

## Identidade visual

Tema claro "Soft Tech". Os tokens ficam em [`src/styles/globals.css`](src/styles/globals.css), no bloco `@theme`.

| Papel | Hex | Como usar |
|---|---|---|
| Fundo da página | `#F6F8FB` | `bg-canvas` |
| Títulos | `#0F172A` | `text-slate-900` |
| Texto | `#1E293B` | `text-slate-800` |
| Texto secundário | `#475569` | `text-slate-600` |
| Ação | `#2563EB` | `bg-blue-600` |
| WhatsApp | `#1FB35C` | `text-whatsapp` |
| Telegram | `#26A5E4` | `text-telegram` |

A barra lateral do painel é escura de propósito: separa a ferramenta do site claro.

Variantes de botão padronizadas em [`src/components/buttonStyles.js`](src/components/buttonStyles.js).

## Assistente de atendimento do site

O botão flutuante abre um chat que conduz o visitante em etapas: nome, necessidade, descrição e um resumo com a solução indicada. Ao final, "Enviar resumo pelo WhatsApp" abre o WhatsApp com a mensagem pronta — o visitante revisa e envia. Nada é armazenado. Textos e opções em [`src/data/chatbot.js`](src/data/chatbot.js).

## Acessibilidade

- `lang="pt-BR"`, um único `h1`, seções com `h2` ligados por `aria-labelledby`.
- Link "Pular para o conteúdo" e foco visível em tudo que é interativo.
- Menu mobile com `aria-expanded`, fecha com `Esc` devolvendo o foco, e fica `inert` quando fechado.
- Diálogos do painel usam `<dialog>` nativo: foco preso, `Esc` fecha, fundo inerte.
- Botões de ícone têm rótulo que descreve a ação, e o rótulo muda com o estado (ver/ocultar senha).
- Animações desativadas com `prefers-reduced-motion`.
