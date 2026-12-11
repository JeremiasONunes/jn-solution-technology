/**
 * Um documento por coleção, no formato que o painel grava de verdade.
 *
 * Fica fora dos arquivos de teste porque dois precisam dele: a suíte de
 * validação, que estraga cada campo para ver a regra recusar, e a suíte de
 * acesso, que só quer um documento aceitável para provar que a coleção está
 * liberada. Fixture duplicada divergiria, e a regra passaria a ser testada
 * contra dois formatos diferentes.
 */

export const AGORA = "2026-12-11T12:00:00.000Z";

/**
 * O documento com a autoria de quem vai gravá-lo.
 *
 * `createdBy` não cabe na fixture: a regra cobra que ele seja o uid de quem
 * escreve, e cada arquivo de teste usa uid diferente.
 */
export const comoDe = (colecao, uid) => ({ ...documentos[colecao], createdBy: uid, updatedBy: uid });

export const documentos = {
  clients: {
    name: "Cliente de Teste", birthDate: "", cpf: "52998224725", phone: "35984197011",
    whatsapp: "", email: "cliente@exemplo.test", cep: "37550000", state: "MG",
    city: "Pouso Alegre", district: "Centro", street: "Rua Um", number: "10",
    complement: "", type: "pf", company: "", status: "ativo", notes: "", createdAt: AGORA,
  },

  products: {
    name: "SSD 480 GB", sku: "SSD-480-SATA", category: "Armazenamento", brand: "Kingston",
    model: "A400", description: "", costPrice: 185, salePrice: 299, stock: 14, minStock: 5,
    status: "ativo", stockLog: [], createdAt: AGORA,
  },

  services: {
    name: "Formatação", category: "Manutenção", description: "", price: 160,
    estimatedTime: "3h", billing: "fixo", status: "ativo", createdAt: AGORA,
  },

  orders: {
    number: 1, clientId: "cli-001", openedAt: AGORA, attendanceType: "balcao",
    status: "aberta", stockWithdrawn: false, discount: 0,
    equipment: { description: "Notebook", brand: "Dell", model: "5490", serial: "" },
    reportedProblem: "Não liga.", diagnosis: "", solution: "", notes: "",
    services: [{ serviceId: "srv-001", name: "Manutenção", price: 140, qty: 1 }],
    products: [], history: [{ at: AGORA, status: "aberta", note: "Ordem aberta." }],
    createdAt: AGORA,
  },

  sales: {
    number: 1, date: "2026-12-11", clientId: null, method: "pix", discount: 0,
    notes: "", status: "concluida",
    items: [{ productId: "prd-001", name: "SSD 480 GB", sku: "SSD-480-SATA", price: 299, qty: 1 }],
    createdAt: AGORA,
  },

  cash: {
    type: "entrada", date: "2026-12-11", amount: 299, method: "pix",
    category: "Venda de produto", description: "Venda VD-2026-0001", notes: "",
    orderId: null, productId: null, saleId: "vd-001", createdAt: AGORA,
  },

  /* meta é heterogênea de propósito: contadores, marcas de semeadura, marcas de
     migração e as preferências do painel. Só o acesso é cobrado. */
  meta: { o: "que", vier: 1 },
};
