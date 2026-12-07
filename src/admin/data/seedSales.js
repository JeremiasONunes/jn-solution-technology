/**
 * Vendas de balcão de demonstração. Valores fictícios.
 *
 * Os lançamentos `cx-018`, `cx-022` e `cx-023` são o espelho em dinheiro
 * destas vendas, e por isso trazem `saleId` — os valores batem exatamente.
 * A venda cancelada não tem lançamento, como fica de verdade depois de um
 * cancelamento: o dinheiro volta e o estoque também.
 *
 * As outras entradas de "Venda de produto" no caixa são lançamentos manuais,
 * sem passar pelo PDV. Isso é possível de propósito: o caixa aceita a entrada
 * direta, e nem toda venda do balcão foi registrada pelo PDV.
 */
export const seedSales = [
  { id: "vd-001", number: 1, date: "2026-12-03", clientId: null, method: "dinheiro",
    discount: 0, notes: "", status: "concluida", createdAt: "2026-12-03T11:30:00.000Z",
    items: [
      { productId: "prd-010", name: "Licença antivírus — 1 ano, 1 dispositivo", sku: "SW-AV-1Y", price: 149, qty: 1 },
    ] },

  { id: "vd-002", number: 2, date: "2026-12-05", clientId: "cli-002", method: "credito",
    discount: 0, notes: "Instalação feita no balcão, sem abrir ordem de serviço.",
    status: "concluida", createdAt: "2026-12-05T16:45:00.000Z",
    items: [
      { productId: "prd-001", name: "SSD 480 GB SATA III", sku: "SSD-480-SATA", price: 299, qty: 1 },
    ] },

  { id: "vd-003", number: 3, date: "2026-12-06", clientId: "cli-005", method: "credito",
    discount: 48, notes: "Desconto combinado por levar os dois itens.",
    status: "concluida", createdAt: "2026-12-06T15:00:00.000Z",
    items: [
      { productId: "prd-004", name: "Roteador Wi-Fi 6 AX1500", sku: "NET-AX1500", price: 419, qty: 1 },
      { productId: "prd-011", name: "Adaptador USB-C para HDMI", sku: "CBL-USBC-HDMI", price: 129, qty: 1 },
    ] },

  { id: "vd-004", number: 4, date: "2026-12-02", clientId: null, method: "debito",
    discount: 0, notes: "", status: "cancelada",
    cancelledAt: "2026-12-02T16:10:00.000Z",
    cancelReason: "Cliente desistiu na hora do pagamento.",
    createdAt: "2026-12-02T15:55:00.000Z",
    items: [
      { productId: "prd-008", name: "Pasta térmica de alta performance 4 g", sku: "MNT-PST-4G", price: 59, qty: 1 },
    ] },
];
