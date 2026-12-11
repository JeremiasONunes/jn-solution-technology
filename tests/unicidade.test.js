import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { importData, restoreDemo, wipeRecords } from "../src/admin/services/backup";
import { createClient, removeClient, updateClient } from "../src/admin/services/clients";
import { clientsRepo, uniquesRepo } from "../src/admin/services/db";
import { createProduct } from "../src/admin/services/products";
import { createService } from "../src/admin/services/serviceCatalog";
import { conferirReservas, reservaId } from "../src/admin/services/uniques";

/* As três guardas de unicidade da Etapa 2 do plano de segurança. Hoje leem a
   coleção inteira e procuram repetido — entre a leitura e a gravação cabe
   outro dispositivo. Estes testes fixam a regra que a reescrita tem de manter;
   a corrida entre dois cadastros simultâneos é a parte que a Etapa 2 conserta,
   e não dá para provar no adaptador local, que grava na hora. */

const cliente = (extra) => ({
  name: "Ana", type: "pf", cpf: "52998224725", email: "", phone: "35988887777", ...extra,
});
const produto = (extra) => ({ name: "Mouse", sku: "MS1", category: "Periférico", salePrice: "50", ...extra });
const servico = (extra) => ({ name: "Formatação", category: "Manutenção", billing: "fixo", price: "100", ...extra });

describe("unicidade", () => {
  beforeEach(() => globalThis.limparBase());

  test("CPF repetido é recusado, e a mensagem diz de quem é", async () => {
    await createClient(cliente());
    await assert.rejects(() => createClient(cliente({ name: "Bruno" })), /já está cadastrado para Ana/);
  });

  test("CPF compara só os dígitos, não o formato", async () => {
    await createClient(cliente());
    await assert.rejects(() => createClient(cliente({ name: "Bruno", cpf: "529.982.247-25" })), /já está cadastrado/);
  });

  test("cliente sem CPF não colide com outro sem CPF", async () => {
    await createClient(cliente({ cpf: "" }));
    await createClient(cliente({ name: "Bruno", cpf: "" }));
  });

  test("editar o próprio cadastro não acusa conflito consigo mesmo", async () => {
    const ana = await createClient(cliente());
    await updateClient(ana.id, cliente({ name: "Ana Maria" }));
  });

  test("SKU repetido é recusado, ignorando caixa", async () => {
    await createProduct(produto());
    await assert.rejects(() => createProduct(produto({ name: "Outro", sku: "ms1" })), /já está em uso/);
  });

  test("nome de serviço repetido é recusado, ignorando caixa", async () => {
    await createService(servico());
    await assert.rejects(() => createService(servico({ name: "formatação" })), /Já existe um serviço/);
  });
});

describe("reserva do valor", () => {
  beforeEach(() => globalThis.limparBase());

  test("o id da reserva é o valor normalizado, com prefixo do tipo", () => {
    assert.equal(reservaId("client-cpf", "529.982.247-25"), "client-cpf-52998224725");
    assert.equal(reservaId("product-sku", " mnt-pst-4g "), "product-sku-MNT-PST-4G");
    assert.equal(reservaId("service-name", "Formatação"), "service-name-formata_195_167_195_163o");
  });

  test("campo vazio não reserva nada", () => {
    assert.equal(reservaId("client-cpf", ""), null);
    assert.equal(reservaId("product-sku", "   "), null);
  });

  /* A codificação tem de ser injetiva: fundir dois valores diferentes faria a
     migração dar duas reservas por um só, e dois cadastros distintos passariam
     a ser "o mesmo" sem erro nenhum. */
  test("valores diferentes nunca viram o mesmo id", () => {
    const ids = ["A.B", "AB", "A_B", "A-B", "A B", "A/B", "A_095B"].map((v) => reservaId("product-sku", v));
    assert.equal(new Set(ids).size, ids.length, `codificação fundiu valores: ${ids.join(", ")}`);
  });

  test("valor longo demais é recusado antes de virar id", () => {
    assert.throws(() => reservaId("service-name", "á".repeat(100)), /longo demais/);
  });

  test("cadastrar cria a reserva; o id dela aponta para o cadastro", async () => {
    const ana = await createClient(cliente());
    const reserva = await uniquesRepo.get("client-cpf-52998224725");
    assert.equal(reserva?.ownerId, ana.id, "a reserva não aponta para o cadastro");
  });

  /* Critério 2 do plano: trocar o CPF libera o antigo. */
  test("trocar o CPF libera o antigo, e outro cadastro pode usá-lo", async () => {
    const ana = await createClient(cliente());
    await updateClient(ana.id, cliente({ cpf: "11144477735" }));

    assert.equal(await uniquesRepo.get("client-cpf-52998224725"), null, "a reserva antiga ficou órfã");
    assert.equal((await uniquesRepo.get("client-cpf-11144477735"))?.ownerId, ana.id);
    await createClient(cliente({ name: "Bruno" }));
  });

  /* Critério 3 do plano: excluir libera o valor. */
  test("excluir o cadastro libera o CPF para outro", async () => {
    const ana = await createClient(cliente());
    assert.equal(await removeClient(ana.id), true);
    assert.equal(await uniquesRepo.get("client-cpf-52998224725"), null, "a reserva sobreviveu ao cadastro");
    await createClient(cliente({ name: "Bruno" }));
  });

  test("editar sem mexer no CPF mantém a mesma reserva", async () => {
    const ana = await createClient(cliente());
    await updateClient(ana.id, cliente({ name: "Ana Maria" }));
    assert.equal((await uniquesRepo.get("client-cpf-52998224725"))?.ownerId, ana.id);
  });

  test("cadastro antigo, sem reserva, é migrado antes da primeira checagem", async () => {
    /* Gravado direto no repositório, como os que existiam antes desta etapa. */
    const antigo = await clientsRepo.create({ name: "Antiga", cpf: "52998224725", status: "ativo" });
    assert.equal(await uniquesRepo.get("client-cpf-52998224725"), null);

    await assert.rejects(() => createClient(cliente({ name: "Bruno" })), /já está cadastrado para Antiga/);
    assert.equal(
      (await uniquesRepo.get("client-cpf-52998224725"))?.ownerId,
      antigo.id,
      "não migrou a reserva do cadastro antigo",
    );
  });
});

describe("varredura de reservas órfãs", () => {
  beforeEach(() => globalThis.limparBase());

  /* Critério 5 do plano: a varredura roda sobre a base de teste e acusa zero. */
  test("base coerente acusa zero", async () => {
    await createClient(cliente());
    await createProduct(produto());
    await createService(servico());
    assert.deepEqual(await conferirReservas(), []);
  });

  test("acusa reserva cujo dono não existe mais", async () => {
    const ana = await createClient(cliente());
    /* Apaga o cadastro por fora, sem passar pela operação que solta a reserva
       — é o que acontece se uma transação ficar pela metade. */
    await clientsRepo.remove(ana.id);

    const [orfa, ...resto] = await conferirReservas();
    assert.equal(resto.length, 0);
    assert.equal(orfa.id, "client-cpf-52998224725");
  });

  test("acusa reserva de tipo que o painel não cria", async () => {
    await uniquesRepo.replaceAll([{ id: "coisa-estranha-1", ownerId: "x" }]);
    assert.deepEqual((await conferirReservas()).map((r) => r.id), ["coisa-estranha-1"]);
  });

  test("reserva órfã diz que o valor está preso, e aponta a varredura", async () => {
    const ana = await createClient(cliente());
    await clientsRepo.remove(ana.id);
    await assert.rejects(() => createClient(cliente({ name: "Bruno" })), /varredura de reservas órfãs/);
  });
});

/* O critério da Etapa 6 do plano de segurança é a restauração dar certo, e não
   só o arquivo existir. Trocar a base inteira não tocava nas reservas: as
   antigas prendiam valores que ficaram livres, e a marca de migração seguia
   dizendo que já rodou — a unicidade saía do ar sem avisar ninguém. */
describe("trocar a base inteira refaz as reservas", () => {
  beforeEach(() => globalThis.limparBase());

  const bruno = {
    id: "c9", name: "Bruno", type: "pf", cpf: "11144477735",
    email: "", phone: "", status: "ativo", createdAt: "2026-01-01T12:00:00.000Z",
  };

  test("importar backup solta o CPF que saiu e prende o que entrou", async () => {
    await createClient(cliente());
    await importData({ clients: [bruno] });

    // O CPF da Ana não está mais na base, então voltou a ficar livre.
    await createClient(cliente({ name: "Carla" }));
    // O do Bruno veio no arquivo e passou a estar em uso.
    await assert.rejects(
      () => createClient(cliente({ name: "Dani", cpf: "11144477735" })),
      /já está cadastrado para Bruno/,
    );
  });

  test("esvaziar a base solta todos os valores", async () => {
    await createClient(cliente());
    await createProduct(produto());
    await createService(servico());
    await wipeRecords();

    assert.deepEqual(await uniquesRepo.list(), []);
    await createClient(cliente({ name: "Carla" }));
    await createProduct(produto({ name: "Outro" }));
    await createService(servico({ description: "" }));
  });

  test("voltar à demonstração prende os valores da demonstração", async () => {
    await restoreDemo();
    const [primeiro] = await clientsRepo.list();
    await assert.rejects(
      () => createClient(cliente({ name: "Dani", cpf: primeiro.cpf })),
      /já está cadastrado/,
    );
  });

  test("não sobra reserva órfã depois da troca", async () => {
    await createClient(cliente());
    await importData({ clients: [bruno] });
    await createClient(cliente({ name: "Carla" }));
    assert.deepEqual(await conferirReservas(), []);
  });
});
