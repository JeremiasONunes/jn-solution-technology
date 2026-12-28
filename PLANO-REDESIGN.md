# Plano de redesign — rotas públicas

Escrito em 28/12/2026, na branch `design`. Cobre `/`, `/servicos`, `/cases`,
`/sobre` e `/contato`. O painel `/admin` fica fora, por regra.

Este é o primeiro plano desta série escrito **depois de olhar o site num
navegador**. Os planos anteriores mediram o HTML gerado; este viu a página em
1440, 1024, 768, 390 e 320 px. Onde eu supus, está escrito que supus.

---

## 1. O diagnóstico, em uma frase

O site não é feio — é **genérico**. Está bem executado e não tem assinatura.

Três coisas sustentam esse diagnóstico, e são elas que as etapas atacam:

**1.1 A página inteira tem um tom só.** Do topo ao rodapé são 3.700 px de
cartão branco arredondado sobre o mesmo degradê azul claro. Não há mudança de
valor, de escala nem de material em nenhum momento. Toda seção pesa o mesmo,
então nada é importante. É o motivo de a página parecer longa.

**1.2 Para uma empresa de TI, não existe vocabulário técnico visual.** Nenhum
diagrama, nenhuma malha visível, nenhum desenho de sistema, nenhuma planta.
O único sinal de tecnologia é a palavra "Tecnologia" no título e o escudo 3D.
Existe um `bg-grid` no CSS, mas a 4,5% de opacidade e sob uma máscara radial
ele é invisível — decoração que não decora.

**1.3 Falta material.** A home tem **5 seções visíveis**; `/servicos` e
`/cases` têm **2**; `/sobre` tem 3; `/contato` tem 2. Páginas curtas demais
para sustentar as buscas que o trabalho de SEO mira, e curtas demais para que
qualquer ritmo visual tenha onde acontecer.

### O que já é bom, e não deve ser tocado

- **A seção de cases.** São capturas reais de produtos reais — RestroGestão e
  Conta Que Vai. É o conteúdo mais honesto e mais forte do site inteiro.
- **O escudo 3D no Hero.** Tem presença, é próprio, e já está otimizado.
- **A paleta.** Azul, fundo branco-azulado, texto ardósia. Funciona e fica.

---

## 2. O que "design tecnológico" vai significar aqui

Isto precisa ser decidido antes da primeira linha, senão vira gosto.

**Não vai ser:** neon, roxo, brilho, fundo preto, terminal verde, partículas,
"IA". Esse vocabulário é de ficção científica e de startup genérica, e diria
sobre a JNunes exatamente o que o site diz hoje: nada em particular.

**Vai ser a planta desenhada.** Coisas vistas de cima, medidas, rotuladas: a
linguagem de quem abre o equipamento, mede a rede e desenha o sistema antes de
propor. Isso tem três virtudes:

1. **É verdade sobre o negócio.** O diferencial declarado da empresa é
   entender o problema antes de propor a solução. Planta desenhada é a imagem
   literal disso.
2. **Preserva a paleta.** Planta técnica é feita de uma cor e uma linha. A cor
   já existe.
3. **É construível sem inventar nada.** Não há fotos reais da operação, e o
   PROMPT MASTER proíbe inventar cliente, caso, estatística ou certificação.
   Um diagrama de como um serviço funciona é estrutura, não alegação.

---

## 3. Decisões tomadas, para você discordar agora e não depois

**3.1 A fonte continua Sora.** A ferramenta de direção de arte sugeriu
Familjen Grotesk. Recusado: a Sora foi publicada há duas semanas, é geométrica,
custa 33 kB e já faz o trabalho. Trocar de fonte de novo é rotatividade sem
ganho.

**3.2 Vai existir superfície escura, e isso não quebra a regra das cores.**
Você pediu para não perder as cores padrão. A proposta usa o **mesmo azul,
escurecido** — não uma cor nova. Sem pelo menos uma superfície escura não há
como criar ritmo numa página clara, e ritmo é o item 1.1, o defeito mais caro.
Se você preferir manter tudo claro, a Etapa B muda: o ritmo passa a vir só de
escala e espaço, o que funciona, mas menos.

**3.3 Os desenhos são desenhados, não fotografados.** Pelo motivo do item 2.3.

**3.4 Nenhuma biblioteca de animação.** Igual ao plano anterior: `@keyframes`
e `animation-timeline` nativos, dentro de `prefers-reduced-motion`. O
orçamento do pacote público é 332 kB e hoje estamos em 298,53 kB.

---

## 4. As etapas

Oito, cada uma do tamanho de um commit, em ordem de dependência. O material
vem antes do que é feito com ele.

### Etapa A — O material

Fundação. Sem isto, as etapas seguintes não têm onde assentar.

- A malha deixa de ser invisível: opacidade útil, máscara repensada, e passa a
  ser **elemento**, não textura de fundo. Aparece onde significa alguma coisa.
- Uma escala de superfícies em vez de uma só: fundo da página, cartão claro,
  e uma superfície profunda (azul escurecido).
- Tokens de traço para os desenhos: espessura, cor da linha, cor do destaque.

**Aceite:** os tokens existem, o build passa, e **nenhuma página mudou de
aparência ainda** — esta etapa só prepara.

### Etapa B — Ritmo

O defeito 1.1, atacado diretamente.

- As seções alternam superfície em vez de repetir a mesma.
- Uma seção em superfície profunda, escolhida por peso: a de cases, que é o
  conteúdo mais forte e o ponto onde a página precisa mudar de respiração.
- Mudança de escala no meio da página, que é o que separa uma página longa de
  uma página que se percorre.

**Aceite:** percorrendo a home de ponta a ponta, há pelo menos duas trocas de
superfície e uma de escala. Contraste reconferido em cada combinação nova.

### Etapa C — Os diagramas

O coração do pedido. É aqui que "tecnológico" deixa de ser adjetivo.

- Um conjunto de desenhos SVG em um arquivo, no traço definido na Etapa A.
- Cada serviço ganha um esquema que diz o que ele é — rede, máquina aberta,
  sistema — no lugar do ícone de linha genérico que hoje é igual para todos.
- O processo de três passos (`workSteps`, hoje enterrado no `/sobre`) vira um
  caminho desenhado.

**Aceite:** os desenhos carregam informação — alguém que olhe sem ler o texto
entende do que a seção trata. Nenhum deles é decorativo. Custo em bytes medido
e dentro do orçamento.

### Etapa D — Hero

- O título cai de **três linhas para duas**. Três linhas foi apontado nos
  cinco tamanhos de tela pela conferência em navegador.
- O escudo ganha contexto técnico em vez de flutuar no vazio: a malha
  ancorando, a profundidade por rolagem que já existe amarrada ao desenho.

**Aceite:** título em duas linhas de 1440 a 320 px. O escudo continua sendo o
elemento dominante — ele não perde espaço, ganha chão.

### Etapa E — Serviços

- O trio de cartões idênticos é desfeito. Três caixas iguais lado a lado é o
  padrão que a direção de arte manda evitar e que a conferência apontou em
  1440 e 1024.
- Resume-se o problema registrado no plano anterior (item 2.2): o cartão do
  resumo na home e o cartão completo em `/servicos` são quase iguais, então
  sair de um para o outro parece não ter saído do lugar. Passam a ser coisas
  diferentes: na home, convite; em `/servicos`, a explicação com o diagrama.

**Aceite:** home e `/servicos` não se confundem. Nenhum trio de cartões
iguais sobra em nenhuma rota.

### Etapa F — Cases e processo

- A seção de cases muda de escala: um caso em tamanho grande, os demais
  menores. É o que a direção de arte chama de levar uma parte ao tamanho real.
- O processo de três passos sobe para a home, como diagrama da Etapa C.

**Aceite:** a home passa de 5 para **8 seções distintas**, todas com material
real — nenhuma inventada para encher.

### Etapa G — As páginas internas

`/servicos`, `/cases`, `/sobre` e `/contato` têm 2 a 3 seções cada e herdam
tudo o que foi feito acima, mas precisam de trabalho próprio:

- A seção "Por que escolher a JNunes" é a mais fraca do site: texto solto
  flutuando, com ícone minúsculo, e coluna estreita demais em 1024 px.
- `/contato` tem 1.816 caracteres — a mais curta das cinco.

**Aceite:** nenhuma rota abaixo de 4 seções. A conferência em navegador não
reclama mais de coluna estreita nem de texto flutuando.

### Etapa H — Acabamento e verificação

- Rótulos do menu se encostando em 390, 768 e 320 px.
- Texto sobre imagem com risco de se misturar, em 1440, 1024 e 320 px.
- Apagar o que está morto: `PhotoStack` e `heroPhotos` não são usados por
  ninguém.
- Conferência em navegador nas **cinco rotas**, nos cinco tamanhos.
- Reauditoria de acessibilidade: contraste de cada combinação nova, hierarquia
  de títulos, foco visível sobre superfície escura.
- Suíte de testes e portão de SEO.

**Aceite:** a conferência em navegador não devolve nenhum item de correção nas
cinco rotas. Os 206 testes passam. O pacote público abaixo de 332 kB.

---

## 5. O que este plano não resolve

**Seu, e continua travado:**

- `siteConfig.email` está vazio — o rodapé não tem e-mail.
- `og-image.jpg` traz "JN Soluções Tecnológicas", uma grafia antiga da
  empresa, com o escudo chapado que não é mais usado. É a imagem que aparece
  quando alguém compartilha o site. Nenhuma etapa acima a conserta, porque
  refazer uma composição com foto sem ver o resultado entregaria coisa pior.
- Se publica endereço de rua, além da cidade.

**Fora de alcance por falta de material:** as seis páginas de serviço que o
PROMPT MASTER pede — consultoria, suporte empresarial, automação, criação de
sites. Elas seguem travadas desde novembro por conteúdo que só você tem.

**Não verificado neste plano:** o impacto nos documentos impressos. As etapas
tocam só o site público, mas a Etapa A mexe em tokens compartilhados, e a
ordem de serviço é medida para caber em A4. Vai precisar de conferência na
Etapa H.
