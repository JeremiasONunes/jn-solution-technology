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

O que está no lugar:

- Autenticação no servidor (Firebase Auth); nenhuma senha no código.
- Acesso por lista: estar logado não libera nada, só a existência de `users/{uid}`.
- Regras publicadas em [`firestore.rules`](firestore.rules), com lista fechada de coleções — uma coleção nova fica inacessível até ser citada lá.
- Cabeçalhos: HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy.
- Dados em São Paulo, pela LGPD.

O que **ainda não** está, e é importante saber:

- **As regras não validam o formato do que é gravado.** Elas decidem quem entra, não o que pode ser escrito. As travas de valor — estoque não negativo, não receber acima do total da ordem — rodam no navegador. Protegem contra erro de operação, não contra alguém já liberado gravando por fora.
- **As operações não são transações.** Nove delas leem e depois gravam. Dois dispositivos vendendo a última unidade ao mesmo tempo passam os dois. Os números de ordem e de venda vêm de `max + 1` e podem colidir.
- **O papel (`role`) é decorativo.** Aparece na tela e não decide nada: qualquer conta liberada pode tudo. Não dê acesso a um funcionário antes de resolver isso.
- Sem CSP, sem backup automático do Firestore, sem registro de quem alterou o quê.

## Testes

**Não há runner de testes configurado neste repositório** (`npm test` não existe). As verificações feitas durante o desenvolvimento foram executadas por arquivos descartáveis, empacotados com rolldown e rodados no Node — eles não estão versionados. Antes de evoluir o sistema, vale trazer essas verificações para dentro do projeto, começando pelas regras do Firestore com `@firebase/rules-unit-testing`: hoje elas são a única barreira real e não têm nenhum teste.

## Publicar na Vercel

1. Importe o repositório em **Add New → Project**. A Vercel detecta o Vite.
2. **Settings → Environment Variables:** as variáveis `VITE_FIREBASE_*`. Sem elas o painel publicado não abre.
3. Deploy.

O [`vercel.json`](vercel.json) já define:

- `rewrites` do `/admin` para a raiz, para o roteador do painel funcionar em recarregamento direto. O destino é `/` e não `/index.html` de propósito: com `cleanUrls`, `/index.html` responde 308 e o rewrite falharia.
- Cache imutável de um ano para `/assets` (nomes com hash).
- Cabeçalhos de segurança.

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
