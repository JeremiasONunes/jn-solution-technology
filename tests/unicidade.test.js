import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { createClient, updateClient } from "../src/admin/services/clients";
import { createProduct } from "../src/admin/services/products";
import { createService } from "../src/admin/services/serviceCatalog";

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
