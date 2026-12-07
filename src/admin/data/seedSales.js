/**
 * Vendas de balcão de demonstração. Valores fictícios.
 *
 * Toda entrada de "Venda de produto" no caixa tem uma venda aqui, e toda
 * venda concluída tem o lançamento correspondente — mesmo valor, mesma data.
 * Essa correspondência é o que a regra do painel garante: venda de produto
 * só entra pelo PDV, nunca à mão no caixa.
 *
 * A venda cancelada (vd-005) não tem lançamento, como fica de verdade depois
 * de um cancelamento: o dinheiro volta e o estoque também.
 *
 * Os números seguem a ordem em que as vendas aconteceram.
 */
export const seedSales = [
  { id: "vd-001", number: 1, date: "2026-11-07", clientId: null, method: "debito",
    discount: 0, notes: "", status: "concluida", createdAt: "2026-11-07T15:20:00.000Z",
    items: [
      { productId: "prd-001", name: "SSD 480 GB SATA III", sku: "SSD-480-SATA", price: 299, qty: 1 },
    ] },

  { id: "vd-002", number: 2, date: "2026-11-17", clientId: null, method: "pix",
    discount: 0, notes: "", status: "concluida", createdAt: "2026-11-17T16:00:00.000Z",
    items: [
      { productId: "prd-003", name: "Fonte ATX 500W 80 Plus", sku: "PSU-500-80P", price: 349, qty: 1 },
    ] },

  { id: "vd-003", number: 3, date: "2026-11-27", clientId: null, method: "dinheiro",
    discount: 0, notes: "", status: "concluida", createdAt: "2026-11-27T17:45:00.000Z",
    items: [
      { productId: "prd-007", name: "Teclado e mouse sem fio", sku: "PER-KIT-WL", price: 199, qty: 1 },
    ] },

  { id: "vd-004", number: 4, date: "2026-12-02", clientId: null, method: "debito",
    discount: 0, notes: "", status: "concluida", createdAt: "2026-12-02T15:10:00.000Z",
    items: [
      { productId: "prd-004", name: "Roteador Wi-Fi 6 AX1500", sku: "NET-AX1500", price: 419, qty: 1 },
    ] },

  { id: "vd-005", number: 5, date: "2026-12-02", clientId: null, method: "debito",
    discount: 0, notes: "", status: "cancelada",
    cancelledAt: "2026-12-02T16:10:00.000Z",
    cancelReason: "Cliente desistiu na hora do pagamento.",
    createdAt: "2026-12-02T15:55:00.000Z",
    items: [
      { productId: "prd-008", name: "Pasta térmica de alta performance 4 g", sku: "MNT-PST-4G", price: 59, qty: 1 },
    ] },

  { id: "vd-006", number: 6, date: "2026-12-03", clientId: null, method: "dinheiro",
    discount: 0, notes: "", status: "concluida", createdAt: "2026-12-03T11:30:00.000Z",
    items: [
      { productId: "prd-010", name: "Licença antivírus — 1 ano, 1 dispositivo", sku: "SW-AV-1Y", price: 149, qty: 1 },
    ] },

  { id: "vd-007", number: 7, date: "2026-12-05", clientId: "cli-002", method: "credito",
    discount: 0, notes: "Instalação feita no balcão, sem abrir ordem de serviço.",
    status: "concluida", createdAt: "2026-12-05T16:45:00.000Z",
    items: [
      { productId: "prd-001", name: "SSD 480 GB SATA III", sku: "SSD-480-SATA", price: 299, qty: 1 },
    ] },

  { id: "vd-008", number: 8, date: "2026-12-06", clientId: "cli-005", method: "credito",
    discount: 48, notes: "Desconto combinado por levar os dois itens.",
    status: "concluida", createdAt: "2026-12-06T15:00:00.000Z",
    items: [
      { productId: "prd-004", name: "Roteador Wi-Fi 6 AX1500", sku: "NET-AX1500", price: 419, qty: 1 },
      { productId: "prd-011", name: "Adaptador USB-C para HDMI", sku: "CBL-USBC-HDMI", price: 129, qty: 1 },
    ] },

  { id: "vd-009", number: 9, date: "2026-12-07", clientId: null, method: "pix",
    discount: 0, notes: "", status: "concluida", createdAt: "2026-12-07T10:15:00.000Z",
    items: [
      { productId: "prd-002", name: "Memória RAM 8 GB DDR4 2666 MHz", sku: "RAM-8-DDR4", price: 219, qty: 1 },
    ] },
];
