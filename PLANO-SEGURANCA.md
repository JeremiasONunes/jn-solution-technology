# Plano de segurança — próxima etapa

Fecha as falhas listadas em [README.md](README.md#segurança). Avaliação atual do sistema: **6/10**. Teto realista deste plano sem plano pago: **8,5/10** — o motivo está em [Onde este plano para](#onde-este-plano-para).

Escrito para ser executado em ordem. Cada etapa tem critério de aceitação, porque "feito" sem critério vira opinião.

---

## O que está em falha, e o que cada coisa custa

As falhas não são do mesmo tipo, e confundi-las leva a consertar a errada primeiro.

| Falha | Contra o que protege | Quem é o adversário |
|---|---|---|
| Operações não são transações | Corrupção por uso **legítimo** simultâneo | Dois dispositivos seus, ao mesmo tempo |
| Regras não validam formato | Gravação **direta** no banco, fora do painel | Conta liberada agindo por fora, ou um bug |
| Papel é decorativo | Dano por quem **tem** acesso mas não deveria poder tudo | Um funcionário |
| Sem autoria nos registros | Descobrir **quem** fez depois que foi feito | Ninguém: é investigação |

Transação e regra resolvem problemas diferentes e **nenhuma substitui a outra**. Transação impede que o próprio painel se atropele; regra impede escrita que não passou pelo painel.

### O levantamento, com número

Varrendo a camada de serviços, as corridas se dividem em três famílias:

**1. Saldo e limite — 8 operações.** Leem um agregado e depois gravam contra ele.

`createEntry`, `updateEntry`, `registerPurchase`, `changeOrderStatus`, `withdrawStock`, `adjustStock`, `createSale`, `cancelSale`

**2. Numeração sequencial — 2 geradores.** `nextOrderNumber` e `nextSaleNumber` fazem `max + 1`. Duas ordens criadas juntas recebem o mesmo número.

**3. Unicidade — 3 guardas.** `assertUniqueCpf`, `assertUniqueSku`, `assertUniqueName`. Carregam a coleção inteira e procuram repetido.

A família 3 merece destaque porque **não se resolve com transação**. Conferi a assinatura do SDK: `Transaction.get()` aceita apenas `DocumentReference`, nunca uma consulta. Não existe "nenhum documento casa com este filtro" dentro de uma transação. Precisa de outra estratégia, descrita na Etapa 2.

---

## Ordem e por que ela

```
Etapa 1  Testes no repositório
            │  (nada abaixo é seguro de mexer sem isso)
            ▼
Etapa 2  Transações, contadores e unicidade
            │  (muda a camada de serviços inteira)
            ▼
Etapa 3  Regras que validam o que é gravado
            │  (depende dos testes de regra da Etapa 1)
            ▼
Etapa 4  Papéis de verdade
            │  (depende das regras já validarem formato)
            ▼
Etapa 5  Autoria nos registros
            ▼
Etapa 6  CSP, backup e dependências
```

A Etapa 1 vem primeiro por um motivo prático: as Etapas 2 a 5 reescrevem a camada que move dinheiro e estoque. Fazer isso sem rede de proteção é como trocar a fiação com a casa energizada. Hoje as verificações existem, mas fora do repositório — somem na próxima limpeza da pasta temporária.

---

## Etapa 1 — Testes no repositório

**Problema.** Não há `npm test`. As 286 verificações escritas durante o desenvolvimento vivem numa pasta temporária, não versionadas. E as regras do Firestore — hoje a única barreira real — não têm teste nenhum.

**O que fazer.**

1. Trazer as 7 suítes para `tests/`, mantendo o empacotamento por rolldown que já funciona (sem adicionar framework de teste).
2. Script `npm test` que empacota e roda todas, com `TZ=America/Sao_Paulo` fixo — as suítes de data dependem disso.
3. Adicionar `@firebase/rules-unit-testing` e escrever a suíte das regras contra o emulador.
4. **Ligar a camada de serviços ao emulador.** Uma variável `VITE_FIREBASE_EMULATOR` que faz `firebase.js` chamar `connectFirestoreEmulator` e `connectAuthEmulator`. Sem isso não existe como testar a implementação de produção contra nada.

O item 4 não é detalhe de conforto. Ele é o que torna possível a Etapa 2: sem emulador, os testes de transação rodariam no adaptador local, que executa a função direto por ser síncrono — e passariam mesmo com a implementação Firestore completamente desprotegida.

**Pré-requisito que não é meu.** O emulador do Firestore precisa do Firebase CLI (`npm i -g firebase-tools`) e de **Java** instalado. Vale confirmar isso antes de começar, para não travar no meio.

**Cobertura mínima da suíte de regras:**

- Anônimo não lê nem escreve nada
- Conta autenticada **sem** `users/{uid}` não lê nem escreve nada
- Conta com `users/{uid}` lê e escreve as coleções da lista
- Ninguém escreve em `users`, nem no próprio documento
- Uma conta não lê o documento `users` de outra
- Coleção fora da lista é inacessível mesmo para conta liberada

**Aceitação.** `npm test` roda tudo numa linha e falha com código diferente de zero. A suíte de regras cobre os seis casos acima, **contra o emulador**. Um teste que remova uma coleção do `firestore.rules` faz a suíte quebrar. A camada de serviços consegue apontar para o emulador por variável de ambiente.

**Esforço estimado:** 10 a 16 horas.

---

## Etapa 2 — Transações, contadores e unicidade

### 2.1 Primitiva de transação no contrato

**Problema.** As 8 operações da família 1 leem e depois gravam. Entre as duas coisas cabe outro dispositivo.

**O que fazer.** Adicionar `withTransaction(fn)` ao contrato do repositório, implementado nos dois adaptadores:

- **Firestore:** `runTransaction`
- **Local (dublê de teste):** executa a função direto — `localStorage` é síncrono e de thread única, então não há o que coordenar

Assim a camada de serviços continua sem saber qual backend está embaixo, que é o que mantém os testes possíveis.

**Três restrições do Firestore que mudam como o código é escrito** — e que precisam estar em comentário no próprio arquivo, porque são invisíveis a quem lê depois:

1. **Toda leitura antes de toda escrita.** Ler depois de escrever dentro da transação é erro.
2. **A função pode rodar várias vezes.** O Firestore reexecuta em caso de conflito. Nada de efeito colateral lá dentro: sem toast, sem navegação, sem gravar em outro lugar.
3. **Só leitura de documento, nunca consulta.** É o que inviabiliza as guardas de unicidade.

**Aceitação — e aqui o critério precisa ser específico.** As 8 operações passam por `withTransaction`. A prova de concorrência roda **contra o emulador do Firestore, com o `runTransaction` de verdade**, e não contra o adaptador local.

O motivo é direto: o adaptador local executa a função de transação na hora, porque `localStorage` é síncrono e de thread única. Um teste de concorrência contra ele passa sempre — inclusive com a implementação Firestore errada. Seria um teste que só serve para dar sensação de cobertura.

O teste real: semear um produto com estoque 1, disparar dois `createSale` com `Promise.all`, e verificar que exatamente um resolve, o outro falha com saldo insuficiente, e o estoque final é 0 — nunca −1. Repetir o mesmo formato para `createEntry` sobre a mesma ordem (dois recebimentos que, somados, passariam do total) e para `adjustStock`.

### 2.2 Contadores sequenciais

**Problema.** `max + 1` colide.

**O que fazer.** Documento `meta/counters` com `orderNumber` e `saleNumber`. Dentro da transação: ler, somar 1, gravar. **Não usar `increment()`** — ele é transformação de campo e não pode ser lido de volta na mesma transação, e precisamos do número para montar o registro.

Migração: semear o contador com o maior número já existente, senão a primeira ordem nova repete um número antigo.

**Aceitação.** Contra o emulador: duas ordens criadas em paralelo recebem números diferentes e consecutivos. Com base já populada, a próxima ordem continua a sequência em vez de voltar a 1.

### 2.3 Unicidade por documento

**Problema.** `assertUniqueCpf`, `assertUniqueSku` e `assertUniqueName` carregam a coleção e procuram repetido — e isso não cabe numa transação.

**O que fazer.** Coleção `uniques`, com um documento por valor reservado, cujo **ID é o próprio valor normalizado**:

```
uniques/client-cpf-12345678900
uniques/product-sku-MNT-PST-4G
uniques/service-name-formatacao-com-backup
```

Dentro da transação: `tx.get` no documento de reserva; se existir, recusa; se não, `tx.set` junto com o registro. Como o ID é o valor, o próprio Firestore garante que não há dois.

#### A reserva precisa de regra própria, não da lista liberada

Jogar `uniques` na lista geral de coleções seria **abrir um buraco ao fechar outro**. Com a regra atual (`allow read, write` para quem está na lista), qualquer conta liberada poderia:

- sobrescrever a reserva de outro registro e roubar o valor;
- apagar uma reserva e liberar um CPF que está em uso;
- criar reservas arbitrárias só para sequestrar valores que ninguém usa ainda.

A reserva é dado de controle, não dado de cadastro, e tem de ser tratada assim:

| Operação | Regra | Por quê |
|---|---|---|
| `create` | permitido a conta liberada, com formato válido | `create` no Firestore já falha se o documento existe — é a trava de corrida |
| `update` | **sempre negado** | Reserva não se edita. Trocar valor é apagar uma e criar outra |
| `delete` | conta liberada, documento bem formado | Liberar o valor ao editar ou excluir o registro |
| `read` | conta liberada | O painel precisa consultar |

**O ID precisa ser validado pela regra, não só pelo aplicativo.** Se o painel normaliza CPF tirando pontuação mas alguém grava direto com outro formato, você acaba com duas reservas para o mesmo valor lógico e a unicidade deixa de existir em silêncio. As regras conseguem cobrar o formato do próprio ID com `matches()`:

```
match /uniques/{reserva} {
  allow create: if liberado()
    && reserva.matches('^(client-cpf-[0-9]{11}|client-cnpj-[0-9]{14}|product-sku-[A-Z0-9-]{1,40}|service-name-[a-z0-9-]{1,60})$')
    && request.resource.data.keys().hasOnly(['ownerId', 'createdAt'])
    && request.resource.data.ownerId is string;
  allow read, delete: if liberado();
  allow update: if false;
}
```

A normalização passa a ser contrato escrito em dois lugares que precisam concordar — aplicativo e regra. Divergência entre eles vira teste que quebra, em vez de bug silencioso.

**Limite honesto.** As regras **não conseguem** verificar que quem apaga uma reserva é mesmo o dono dela, porque isso exigiria confirmar que o registro correspondente foi removido na mesma operação, e regra não enxerga transação. Uma conta liberada e mal-intencionada ainda consegue apagar uma reserva e liberar um valor em uso. O que resta é: o `ownerId` deixa rastro de qual registro a detinha, e fechar esse vão de vez cai na mesma limitação de [Onde este plano para](#onde-este-plano-para).

#### O resto do trabalho

- **Migração:** criar as reservas dos registros que já existem, antes de ligar a checagem — senão o primeiro cadastro novo colide com dado antigo sem reserva.
- **Edição:** trocar o CPF libera a reserva antiga e toma a nova **na mesma transação**. Se só tomar a nova, a antiga vira órfã e bloqueia o valor para sempre.
- **Exclusão:** remover o registro libera a reserva, também na mesma transação.
- **Varredura de órfãs:** uma verificação que lista reservas cujo `ownerId` não existe mais. Reserva órfã é o modo de falha desta solução, e não é visível pela interface.

**Aceitação.** Contra o emulador:

1. Dois cadastros concorrentes com o mesmo CPF: um passa, o outro recebe a mensagem de CPF já cadastrado.
2. Editar o CPF de um cliente e em seguida cadastrar outro com o CPF antigo: funciona (prova que a reserva foi liberada).
3. Excluir um cliente e recadastrar com o mesmo CPF: funciona.
4. Nas regras: `update` numa reserva é negado; `create` com ID fora do formato é negado; `create` com campo extra é negado.
5. A varredura de órfãs roda sobre a base de teste e acusa zero.

**Esforço estimado da Etapa 2:** 20 a 30 horas. É a maior, e a que mais mexe em código que já funciona.

---

## Etapa 3 — Regras que validam o que é gravado

**Problema.** Contei: **zero** checagens de formato no `firestore.rules`. Elas decidem quem entra, não o que pode ser escrito. Uma conta liberada grava, pelo console do navegador, um produto com estoque `-500` ou uma venda com desconto maior que o total.

**O que fazer.** Uma função de validação por coleção. O que as regras **conseguem** cobrar:

| Verificação | Exemplo neste sistema |
|---|---|
| Campos obrigatórios e tipos | `name` é string não vazia; `stock` é número |
| Faixa de valor | `stock >= 0`; `amount > 0`; `discount >= 0` |
| Pertencimento a conjunto | `status` só entre os status conhecidos; `method` só entre as formas de pagamento |
| Imutabilidade | `number` de uma ordem não muda depois de criada; `createdAt` idem |
| Campos inesperados | `hasOnly([...])` recusa o que o painel não grava |
| Coerência interna do documento | `discount <= subtotal` dentro da própria venda |

O que elas **não conseguem**: somar documentos. "Soma dos lançamentos vinculados ≤ total da ordem" exige ler vários documentos e acumular, e a linguagem de regras não faz isso. Fica no aplicativo, dentro da transação da Etapa 2.

**Ordem de trabalho importante.** Escrever o teste da regra antes da regra. Regra publicada errada ou te tranca para fora, ou deixa passar sem avisar — e nos dois casos você só descobre em produção.

**Aceitação.** Para cada coleção, um teste que grava documento válido (passa) e pelo menos três inválidos (recusados): campo faltando, tipo errado, valor fora da faixa. Um teste que prova que `number` de ordem existente não pode ser alterado.

**Esforço estimado:** 10 a 16 horas.

---

## Etapa 4 — Papéis de verdade

**Problema.** O `role` aparece no canto da tela e não decide nada. Confirmei: a única referência no código inteiro é o `<span>` que o exibe. No dia em que você criar acesso para um funcionário, ele poderá apagar qualquer cliente e zerar o caixa.

**O que fazer.** Dois papéis, definidos pelo que a operação realmente pede:

| | `admin` | `operador` |
|---|---|---|
| Clientes, produtos, serviços | tudo | criar e editar, **não excluir** |
| Ordens de serviço | tudo | criar, editar, mudar status |
| PDV e vendas | tudo | vender; **não cancelar** venda |
| Caixa | tudo | **só leitura**, fora das entradas geradas pelo PDV |
| Configurações e backup | tudo | sem acesso |

O corte segue um princípio: operador faz o trabalho do dia; o que **apaga histórico** ou **mexe em dinheiro à mão** fica com o dono.

Cobrar isso em dois lugares, e os dois são necessários:

- **Nas regras**, via `get(/databases/$(db)/documents/users/$(request.auth.uid)).data.role`. É a trava real.
- **Na interface**, escondendo o que a pessoa não pode fazer. Não é segurança — é não oferecer um botão que vai falhar.

**Custo a considerar:** cada `get()` dentro de uma regra é uma leitura cobrada. O resultado é reaproveitado dentro da mesma requisição, então o impacto é pequeno, mas existe e cresce com o uso.

**Aceitação.** Testes de regra provando que `operador` recebe negativa ao excluir cliente, cancelar venda e gravar no caixa, e recebe permissão ao criar ordem. Teste provando que ninguém consegue alterar o próprio `role`.

**Esforço estimado:** 8 a 12 horas.

---

## Etapa 5 — Autoria nos registros

**Problema.** `history` nas ordens e `stockLog` nos produtos registram **o que** mudou, nunca **quem** mudou. Com um único usuário isso não fez falta. Com dois, faz.

**O que fazer.** `createdBy` e `updatedBy` em todo registro, gravados pelo repositório e **cobrados pelas regras**:

```
request.resource.data.createdBy == request.auth.uid
```

Cobrar na regra é o que diferencia autoria de enfeite: sem isso, quem grava por fora escreve o uid que quiser. Incluir o uid também nas entradas de `history` e `stockLog`.

**Aceitação.** Teste que prova a recusa de um documento cujo `createdBy` não é o uid de quem está gravando. Teste que prova que `createdBy` não pode ser alterado depois.

**Esforço estimado:** 4 a 6 horas.

---

## Etapa 6 — CSP, backup e dependências

**Content-Security-Policy.** Hoje não existe. Com React o risco de XSS é baixo, porque ele escapa a saída por padrão, mas CSP é defesa em profundidade e o painel renderiza texto digitado por pessoas.

Cuidado ao montar: precisa liberar o que o Firebase e o Speed Insights realmente usam — `connect-src` para `*.googleapis.com` e `*.firebaseio.com`, e o script do Speed Insights na própria origem. **CSP apertada demais quebra o login em produção e passa no desenvolvimento**, então testar no deploy de prévia antes de ir para produção.

**Backup — e a restauração, que é a parte que importa.** O Firestore só faz backup agendado no plano pago. Enquanto isso, o export JSON que já existe vira rotina: lembrete semanal e um lugar combinado para guardar o arquivo.

Mas gerar arquivo não é estratégia de recuperação. **Backup nunca restaurado é promessa.** O critério desta etapa não é "existe backup", é **"a restauração foi executada e deu certo"**:

1. Exportar a base real.
2. Criar um projeto Firebase separado, de teste, e importar o arquivo lá.
3. Entrar no painel apontando para esse projeto e conferir, um a um: clientes, produtos com estoque, ordens com histórico, vendas, lançamentos de caixa e as configurações da empresa.
4. Anotar no README quanto tempo levou e o que precisou ser refeito à mão.

O passo 4 é o que transforma isso em plano: no dia do problema real, você vai estar sob pressão e precisa saber se a volta leva vinte minutos ou um dia. Repetir o ensaio a cada mudança de formato do backup (`BACKUP_VERSION`).

**Dependências.** Ativar o Dependabot no repositório. As 4 vulnerabilidades atuais do `@grpc/grpc-js` estão em código que não chega ao navegador — verifiquei chunk por chunk — mas isso precisa ser reconferido a cada atualização, e ninguém vai lembrar.

**Aceitação.** CSP ativa em produção com login, PDV e PDF funcionando. Dependabot abrindo PR. **Restauração ensaiada de ponta a ponta num projeto de teste, com o tempo e as pendências registrados no README** — não basta a rotina de exportação estar documentada.

**Esforço estimado:** 8 a 14 horas.

---

## Onde este plano para

Mesmo com tudo acima feito, uma coisa continua fora de alcance, e convém enunciá-la com precisão:

> As regras do Firestore validam **um documento por vez**. Elas não são, e não podem virar, uma camada de processamento confiável para regra de negócio que depende de vários registros.

Elas conseguem dizer que *este* lançamento tem valor positivo, forma de pagamento conhecida e campos no formato certo. Não conseguem dizer que *a soma* dos lançamentos daquela ordem não passa do total dela, nem que *esta* venda não deixa o estoque negativo — para isso teriam de ler outros documentos e acumular.

Portanto esses dois invariantes seguem garantidos pelo aplicativo, dentro das transações da Etapa 2. E isso tem um alcance definido:

| | Protegido depois deste plano? |
|---|---|
| Dois dispositivos seus vendendo a última unidade | **Sim** — transação |
| Erro de operação no formulário | **Sim** — validação no painel e na regra |
| Gravação direta com documento malformado | **Sim** — regra valida formato |
| Operador fazendo o que não lhe cabe | **Sim** — papel cobrado na regra |
| **Conta liberada montando um documento válido que viola uma soma** | **Não** |

A última linha é a diferença entre proteger contra erro e proteger contra intenção. Um lançamento de R$ 50.000 numa ordem de R$ 99 é um documento perfeitamente bem formado: tem valor positivo, forma de pagamento válida, todos os campos no tipo certo. A regra o aceita, porque para recusá-lo precisaria somar os outros lançamentos daquela ordem.

Fechar esse vão exige **Cloud Functions**: as operações de dinheiro e estoque passariam a rodar no servidor, e as regras negariam **qualquer** escrita direta do cliente em `cash`, `sales` e no estoque de `products` — a única porta passaria a ser a função. Isso não é refinamento do que está aqui; é a troca de "o banco confia no que o cliente manda, se estiver bem formado" por "o banco não aceita nada que o servidor não tenha processado".

Functions exigem o plano **Blaze**, com cartão cadastrado. Fica de fora deste plano por decisão de escopo, não por falta de necessidade — e o gatilho para reabrir é o mesmo da Etapa 4: a entrada de alguém além de você.

Também fica de fora: **multi-tenancy**. Hoje é um projeto Firebase por loja. Atender várias lojas no mesmo banco é outro produto, não um ajuste de segurança.

---

## Resumo

| Etapa | Entrega | Esforço |
|---|---|---|
| 1 | Testes no repositório, regras e emulador ligado à camada de serviços | 10–16 h |
| 2 | Transações, contadores e unicidade com reserva | 20–30 h |
| 3 | Regras validando formato | 10–16 h |
| 4 | Papéis cobrados em regra e interface | 8–12 h |
| 5 | Autoria cobrada em regra | 4–6 h |
| 6 | CSP, dependências e **restauração ensaiada** | 8–14 h |
| | **Total** | **60–94 h** |

As estimativas são de trabalho concentrado, com os testes já de pé a partir da Etapa 1.

**Se só der para fazer uma coisa:** Etapa 1. Não porque seja a mais urgente, mas porque sem o emulador ligado não existe como provar nada do que vem depois: o teste de concorrência roda no adaptador local, passa, e não significa nada. E porque as regras, que hoje seguram tudo sozinhas, nunca foram testadas uma única vez.

**Se der para fazer duas:** Etapa 1 e Etapa 4. Papéis é a única falha que impede concretamente algo que você provavelmente quer fazer em breve, que é dar acesso a outra pessoa.
