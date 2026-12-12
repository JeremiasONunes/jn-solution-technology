# Plano de design — JNunes Tech

Relatório de 11/12/2026. Duas auditorias nas páginas públicas (`/`, `/servicos`,
`/cases`, `/sobre`, `/contato`), mais o caminho para marca e movimento.

Tudo aqui foi medido no HTML gerado em `dist` e nas cores reais do CSS
compilado. Onde eu supus, está escrito que supus.

---

## 1. Acessibilidade (WCAG 2.2, alvo AA)

### Tier 1 — consertar antes de publicar

**1.1 Hierarquia de títulos pula um nível** · WCAG 1.3.1 · Nível A

`/servicos`, `/cases` e `/sobre` saem `h1 → h3`. Causa: a Etapa B promoveu o
título da seção a `h1`, mas os cards dentro dela continuaram `h3`, nível que
fazia sentido quando havia um `h2` acima.

Medido:

| rota | hierarquia | pulo |
|---|---|---|
| `/` | h1 h2 h3 h3 h3 h2 h3 h3 h2 … | nenhum |
| `/servicos` | h1 **h3** h3 h3 h2 … | h1 → h3 |
| `/cases` | h1 **h3** h3 h2 … | h1 → h3 |
| `/sobre` | h1 **h3** h3 h3 h4 … | h1 → h3 |
| `/contato` | h1 h2 h3 h3 h3 h2 … | nenhum |

Quem navega por títulos no leitor de tela perde o nível e não sabe se o card é
filho do `h1` ou de algo que não ouviu.

*Correção:* o nível do título do card entra por prop, como já fiz em
`SectionTitle`. Em página própria o card é `h2`.

**1.2 Âncora leva o conteúdo para baixo do cabeçalho** · WCAG 2.4.11 · Nível AA

O cabeçalho é `fixed` com `pt-3` + `h-16` = **76 px** (80 px em `sm`). Só
`Contact` tem `scroll-mt`, e são 24 px — menos de um terço do necessário.
`ServiceCard` não tem nenhum.

Atinge os três links de serviço do rodapé (`/servicos#manutencao`,
`#infraestrutura`, `#desenvolvimento`) e o "Voltar ao topo" (`#conteudo`): o
alvo encosta no topo da janela e a pílula cobre o começo dele.

*Correção:* `scroll-mt-28 sm:scroll-mt-32` nos alvos de âncora.

### Tier 2 — próxima rodada

**2.1 Contraste de 4,48:1 onde o mínimo é 4,5** · WCAG 1.4.3 · Nível AA

Razões calculadas a partir dos valores oklch do CSS compilado:

| par | razão | mínimo | veredito |
|---|---|---|---|
| slate-600 / branco | 7,56 | 4,5 | passa |
| slate-600 / canvas `#f6f8fb` | 7,11 | 4,5 | passa |
| slate-500 / branco | 4,77 | 4,5 | passa |
| **slate-500 / canvas** | **4,48** | 4,5 | **reprova** |
| slate-700 / branco | 10,34 | 4,5 | passa |
| slate-900 / branco | 17,84 | 3 | passa |
| blue-600 / branco | 5,26 | 4,5 | passa |
| branco / blue-600 | 5,26 | 4,5 | passa |
| ink / whatsapp | 6,51 | 4,5 | passa |

Reprova por 0,02. É a trilha de navegação que adicionei hoje, e qualquer
`text-slate-500` sobre o fundo do site.

*Correção:* `text-slate-600` nesses casos. Vai de 4,48 para 7,11.

**2.2 A trilha tem 20 px de altura e o item atual é link para si mesmo**

WCAG 2.5.8 pede 24 px de alvo; a trilha passa só pela exceção de espaçamento.
E transformar a página atual em link é link que não leva a lugar nenhum.

*Correção:* `py-1` nos itens, e o item atual vira texto, não link.

### Tier 3 — discutível, registrado

**3.1 Contraste de elemento não-textual**

| par | razão | mínimo |
|---|---|---|
| slate-400 / branco (seta da trilha) | 2,63 | 3 |
| slate-200 / branco (borda de card) | 1,23 | 3 |
| slate-300 / branco (borda de chip) | 1,48 | 3 |
| blue-100 / branco (anel do ícone) | 1,22 | 3 |

WCAG 1.4.11 vale para o que é **necessário** para identificar o componente. A
seta é `aria-hidden` e a estrutura vem do `<ol>`; os chips têm texto que os
identifica. Então nenhum é reprovação clara.

Mas 1,23:1 é borda que não existe para quem tem baixa visão. Nos chips
interativos vale subir para slate-300 no mínimo.

### O que passa — verificado, não presumido

- `lang="pt-BR"` nas cinco rotas
- quatro marcos (`header`, `nav`, `main`, `footer`) nas cinco
- "Pular para o conteúdo" nas cinco
- **zero** imagens sem `alt` (6, 3, 5, 4 e 3 imagens por rota)
- **zero** botões sem nome acessível — os quatro têm `aria-label`
- `:focus-visible` com 2 px de blue-600 e 3 px de afastamento → 5,26:1, acima
  dos 3:1 exigidos
- `prefers-reduced-motion` tratado em dois blocos do `globals.css`, com
  `no-preference` para ligar e `reduce` para cortar
- nenhum `aria-labelledby` apontando para id inexistente

Correção de rumo: na primeira passada eu acusei "um link e quatro botões sem
texto acessível". Era artefato da minha própria expressão regular, que não
olhava `aria-label` nem `sr-only`. Conferido um por um: nenhum existe.

---

## 2. Crítica de design

### 2.1 As páginas internas não se anunciam

O `h1` de `/servicos` usa a mesma classe do `h2` de seção da home: mesmo
tamanho, mesmo peso, mesma posição. Quem chega não percebe que mudou de
página, só que rolou.

Falha o terceiro teste de Krug (ser autoevidente) e a heurística H4, de
consistência: se o papel é diferente, a aparência tem de ser diferente.

### 2.2 Resumo e detalhe são o mesmo card

A home mostra `ServicesSummary`; `/servicos` mostra `ServiceCard`. Ícone no
mesmo lugar, título no mesmo tamanho, mesmo painel de vidro. A única diferença
é a lista de itens.

Inverte a Lei da Similaridade: função diferente, aparência igual. Ir da home
para `/servicos` parece não ter saído do lugar.

### 2.3 As páginas de serviço são becos sem saída

Em `/servicos` não há como pular de um serviço para outro, nem link para
`/cases` onde o serviço virou sistema. O único caminho lateral está no rodapé.

### 2.4 Três grafias do nome, e a pior é a que o cliente manda

| grafia | ocorrências |
|---|---|
| JNunes Tech | 39 |
| JNunes Tech Solution | 6 |
| JNunes Tech Soluções | 1 |

Onde a antiga aparece: `siteConfig.name`, duas mensagens de WhatsApp, o texto
do `About`, e o `404.html`.

O caso mais grave é `whatsappMessages`: a mensagem que o visitante envia diz
"Acessei o site da **JNunes Tech Solution**" — um nome que o site não exibe
mais. O cliente abre a conversa com a marca errada.

A `og-image.jpg` também traz o nome antigo, e é o que aparece em todo
compartilhamento.

### 2.5 Informação que o visitante procura e não acha

`siteConfig.email` e `siteConfig.location` estão vazios, então o rodapé não
tem e-mail nem endereço. Para quem busca "empresa de TI em Pouso Alegre",
ausência de localização drena confiança e enfraquece a busca local.

### 2.6 Uma seção morta na página de conversão

`Offers` mostra "Em breve", com botões desativados e URLs de convite que são
`https://chat.whatsapp.com/SEU-CODIGO-DE-CONVITE`. Aparece em `/` e em
`/contato`.

Seção que não faz nada na página cuja única função é fazer algo.

*Recomendação:* tirar do ar até os grupos existirem. Promessa sem data custa
mais do que entrega.

### 2.7 A tipografia não tem voz

```css
--font-sans:    "Roboto Variable", ...
--font-display: "Roboto Variable", ...
```

São idênticas. Não existe fonte de display — `font-display` é decoração no
código, não decisão de design. O site lê como "Tailwind padrão com Roboto".

### 2.8 A fonte chega depois da primeira pintura

`@fontsource-variable/roboto` é importado em `entry-client.jsx`, vira
`@font-face` no CSS com `font-display: swap`, e não há `rel="preload"` de
fonte em nenhuma rota. O navegador só descobre o `woff2` depois de baixar e
interpretar o CSS.

Resultado: o HTML pré-renderizado pinta na fonte de sistema e troca depois.
Num site cujo HTML já vem pronto, esse pisca-pisca é o defeito mais visível da
primeira impressão — e é exatamente o oposto de "cinematográfico".

### 2.9 Preload duplicado do escudo, com medidas que se contradizem

A home emite **dois** preloads da mesma imagem:

| origem | `sizes` |
|---|---|
| molde do `index.html`, recortado pelo meu `prerender.mjs` | 22rem |
| `JnShield3D`, içado pelo React 19 | 39rem |

Mesma URL, então não há download dobrado, mas as duas dicas de tamanho
discordam. E o React 19 já faz isso sozinho, por página: `/servicos` tem um
preload e eu não configurei nada.

Ou seja, o `preloadHero` que eu criei na Etapa A é redundante. **Apagar.**

---

## 3. Marca: o que fazer

Diagnóstico honesto: a identidade é competente e genérica. Claro, azul, vidro
e Roboto é a aparência padrão de SaaS dos anos 2020. Nada está errado; nada é
memorável.

O único ativo distintivo é o **escudo JN 3D** — e ele aparece uma vez, na home,
e em nenhum outro lugar.

Quatro movimentos, por alavancagem:

1. **Uma fonte de display.** Uma decisão, visível em toda página. Roboto fica
   no corpo. Resolve 2.7 e é o que mais muda a percepção por menos trabalho.
2. **O escudo como sistema, não enfeite.** Marcador de seção, motivo de
   abertura de página, estado de carregamento, indicador de rolagem.
3. **Um nome só.** Inclui a mensagem do WhatsApp e a `og-image.jpg`.
4. **Preencher e-mail e localização.** Confiança e busca local.

---

## 4. "Cinematográfico": o que custa cada caminho

Antes do caminho, a tensão. Você escreveu no PROMPT MASTER: "preserve o design
system existente", "não adicione animações ou bibliotecas pesadas sem
necessidade", e uma seção inteira de Core Web Vitals. O pedido novo contraria
os três. Vale, é seu — mas quero que a conta esteja na mesa.

Dois fatos de orçamento: o pacote público está em **296 kB de um limite de
332 kB**, e boa parte do público está em celular com internet ruim no Sul de
Minas.

| caminho | custo | risco |
|---|---|---|
| Coreografia de entrada com escalonamento e easing de verdade (o sistema `Reveal` já existe) | ~0 kB | nenhum |
| `animation-timeline: scroll()` e `view()` — animação por rolagem nativa em CSS | 0 kB | Safari antigo precisa de alternativa |
| Profundidade por `transform` em camadas (parallax) | ~0 kB | CLS se mal feito |
| Registro escuro só no Hero, resto claro | ~0 kB | coerência da marca |
| Tema escuro completo, com granulado e degradês | ~2 kB CSS | refaz todas as seções, o painel e os documentos impressos |
| Vídeo de fundo | 1–5 MB | mata o LCP, consome dados de celular, política de autoplay |
| GSAP, Framer Motion ou Lenis | 30–60 kB | estoura o orçamento e contraria sua própria restrição |

**Minha recomendação: cinematográfico por coreografia e profundidade, não por
biblioteca nem por repintura escura.** CSS nativo faz 90% disso com zero byte
de pacote, e a base de `prefers-reduced-motion` para pendurar isso já está
pronta e correta.

A menor versão que muda a sensação:

1. abertura de página encenada — trilha, depois `h1`, depois linha de apoio,
   depois conteúdo, escalonados;
2. o escudo como motivo recorrente;
3. a fonte de display;
4. profundidade ligada à rolagem no Hero.

Isso é um site diferente de olhar, sem dependência nova.

A versão grande — tema escuro, vídeo, GSAP — precisa de um "sim" explícito
seu, porque atinge o painel e os documentos impressos, e porque põe o pacote
acima do orçamento.

### O que o movimento não pode quebrar

Entre 25% e 35% das pessoas navegam com movimento reduzido ligado. A base
existe, mas toda animação nova tem de entrar por `[data-reveal]` ou pelo bloco
`no-preference`, e o estado parado precisa parecer intencional, não um site com
defeito.

---

## 5. Ordem sugerida

| etapa | o que entra | tamanho |
|---|---|---|
| **A** | Tier 1 de acessibilidade: hierarquia de títulos e `scroll-mt` | pequena |
| **B** | Nome único, e-mail e localização, `Offers` fora do ar, `og-image` nova | pequena, depende de você |
| **C** | Contraste Tier 2, trilha com alvo maior, item atual sem link | pequena |
| **D** | Fonte de display, com preload | média |
| **E** | Abertura de página encenada e o escudo como motivo | média |
| **F** | Profundidade por rolagem no Hero | média |
| **G** | Apagar o `preloadHero` redundante | pequena |

A ordem é essa porque A e C são defeito, B depende de informação que só você
tem, e D a G são o trabalho de marca — que não vale fazer sobre uma base com
hierarquia quebrada.

---

## 6. Estado da execução

Branch `design`, 12/12/2026. Seis commits, um por etapa.

| etapa | commit | estado |
|---|---|---|
| **A** | `652a506` (na `main`) | feita |
| **C** | `8762c22` | feita |
| **G** | `cad71d4` | feita |
| **B** | `4b9d5e8` | feita em parte — ver abaixo |
| **D** | `800b23d` | feita |
| **E** | `b0fe812` | feita |
| **F** | `3b1de20` | feita |

A ordem de execução trocou: `G` veio antes de `B` e `D` porque mexe no
`<head>`, igual ao preload da fonte, e fazer os dois juntos esconderia qual
mudança causou o quê.

### O que ficou de fora, e por quê

**O e-mail do rodapé.** `siteConfig.email` continua vazio. Só você tem o
endereço.

**A `og-image.jpg`.** Está pior do que a seção 2.4 registrou: traz **"JN
Soluções Tecnológicas"**, uma quarta grafia, mais antiga que a
"JNunes Tech Solution" que o relatório apontou, e o escudo chapado que o site
não usa mais. É peça de design, com foto e composição — refazer sem ver o
resultado seria entregar algo pior que o atual.

**O passo "conteúdo" da abertura encenada.** A seção 4 lista trilha → h1 →
linha de apoio → conteúdo. Os três primeiros entram; o conteúdo não. Esconder
o corpo da página por 250 ms para depois revelá-lo contraria a razão de a
página ser pré-renderizada, e atrasaria o que já está pintado.

**2.2 (resumo e detalhe são o mesmo card) e 2.3 (páginas de serviço são becos
sem saída).** Não estavam nas etapas A–G da seção 5. Continuam valendo.

### O que nenhuma dessas etapas verificou

Nada foi visto em navegador. Tipo, encenação, profundidade por rolagem e
contraste foram medidos no HTML e no CSS gerados, nunca olhados. Em especial:

- a Sora é mais larga que a Roboto, e os títulos têm `tracking` negativo
  ajustado para a Roboto;
- `animation-timeline: scroll()` não foi exercitada;
- os documentos impressos ficaram na Roboto justamente para não mexer na
  medida do A4, mas isso também não foi reconferido com a impressão.
