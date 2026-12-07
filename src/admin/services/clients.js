import { digits, formatCpf } from "../lib/format";
import { collectErrors, required, validateCpf, validateEmail, validatePhone } from "../lib/validation";
import { clientsRepo, ordersRepo } from "./db";
import { orderTotals } from "./orders";

/**
 * Regras do cadastro de clientes.
 *
 * As telas chamam estas funções, nunca o repositório direto: o CPF único e o
 * bloqueio de exclusão com ordens vinculadas são regras do negócio, e quando
 * existir backend elas viram validação de servidor sem mudar a interface.
 */

/** Campos de um cliente novo — também define o formato esperado do registro. */
export const emptyClient = {
  name: "",
  birthDate: "",
  cpf: "",
  phone: "",
  whatsapp: "",
  email: "",
  cep: "",
  state: "MG",
  city: "",
  district: "",
  street: "",
  number: "",
  complement: "",
  type: "pf",
  company: "",
  status: "ativo",
  notes: "",
};

const trim = (value) => String(value ?? "").trim();

/** Data máxima aceita no campo de nascimento: hoje. */
export const maxBirthDate = () => new Date().toISOString().slice(0, 10);

/**
 * Validação de formato dos campos do formulário. Devolve { campo: mensagem }
 * e fica vazio quando tudo passa. As regras que dependem da base (CPF já
 * cadastrado, exclusão com ordens vinculadas) são verificadas na gravação.
 */
export function validateClient(values) {
  return collectErrors({
    name: required(values.name, "Nome"),
    company: values.type === "pj" ? required(values.company, "Empresa") : null,
    cpf: validateCpf(values.cpf),
    email: validateEmail(values.email),
    phone: validatePhone(values.phone),
    whatsapp: values.whatsapp ? validatePhone(values.whatsapp, { optional: true }) : null,
    cep: values.cep && digits(values.cep).length !== 8 ? "CEP deve ter 8 dígitos." : null,
    birthDate:
      values.birthDate && values.birthDate > maxBirthDate()
        ? "Data de nascimento não pode estar no futuro."
        : null,
  });
}

/** Guarda o dado cru e coerente: dígitos sem máscara, texto sem sobra de espaço. */
function normalize(values) {
  const type = values.type === "pj" ? "pj" : "pf";
  return {
    ...values,
    name: trim(values.name),
    email: trim(values.email).toLowerCase(),
    cpf: digits(values.cpf),
    phone: digits(values.phone),
    whatsapp: digits(values.whatsapp),
    cep: digits(values.cep),
    state: trim(values.state).toUpperCase(),
    city: trim(values.city),
    district: trim(values.district),
    street: trim(values.street),
    number: trim(values.number),
    complement: trim(values.complement),
    type,
    // Empresa só faz sentido em pessoa jurídica: trocar o tipo não deixa resíduo.
    company: type === "pj" ? trim(values.company) : "",
    notes: trim(values.notes),
    status: values.status === "inativo" ? "inativo" : "ativo",
  };
}

/** Um CPF não pode pertencer a dois cadastros. */
async function assertUniqueCpf(cpf, exceptId) {
  const target = digits(cpf);
  if (!target) return;
  const rows = await clientsRepo.list();
  const clash = rows.find((row) => digits(row.cpf) === target && row.id !== exceptId);
  if (clash) {
    throw new Error(`O CPF ${formatCpf(target)} já está cadastrado para ${clash.name}.`);
  }
}

export async function listClients() {
  return clientsRepo.list();
}

export async function getClient(id) {
  return clientsRepo.get(id);
}

export async function createClient(values) {
  const data = normalize(values);
  await assertUniqueCpf(data.cpf);
  return clientsRepo.create(data);
}

export async function updateClient(id, values) {
  const data = normalize(values);
  await assertUniqueCpf(data.cpf, id);
  return clientsRepo.update(id, data);
}

/**
 * Exclusão só é permitida sem ordens vinculadas — apagar o cliente deixaria
 * as ordens apontando para um registro inexistente. Com histórico, o caminho
 * correto é inativar.
 */
export async function removeClient(id) {
  const orders = await ordersRepo.list();
  const linked = orders.filter((order) => order.clientId === id);
  if (linked.length > 0) {
    const many = linked.length > 1;
    throw new Error(
      `Este cliente tem ${linked.length} ${many ? "ordens" : "ordem"} de serviço ` +
        `${many ? "vinculadas" : "vinculada"}. Inative o cadastro em vez de excluir, ` +
        "para preservar o histórico.",
    );
  }
  return clientsRepo.remove(id);
}

export async function setClientStatus(id, status) {
  return clientsRepo.update(id, { status: status === "inativo" ? "inativo" : "ativo" });
}

/** Ordens do cliente, com os totais já calculados e o gasto acumulado. */
export async function getClientHistory(id) {
  const orders = await ordersRepo.list();
  const mine = orders
    .filter((order) => order.clientId === id)
    .map((order) => ({ ...order, totals: orderTotals(order) }))
    .sort((a, b) => new Date(b.openedAt ?? 0) - new Date(a.openedAt ?? 0));

  const closed = mine.filter((order) => order.status === "concluida" || order.status === "entregue");
  return {
    orders: mine,
    count: mine.length,
    openCount: mine.filter((order) => !["concluida", "entregue", "cancelada"].includes(order.status)).length,
    billed: closed.reduce((sum, order) => sum + order.totals.total, 0),
    lastOrderAt: mine[0]?.openedAt ?? null,
  };
}

/* --------------------------------- consulta -------------------------------- */

export const clientFilterDefaults = { term: "", type: "todos", status: "todos", city: "todas" };

/**
 * Busca por nome, empresa, e-mail, bairro ou cidade; e, quando o termo tem
 * três dígitos ou mais, também por CPF, telefone e CEP — assim dá para colar
 * um número com ou sem máscara e achar o cadastro.
 */
export function filterClients(rows, filters = clientFilterDefaults) {
  const { term, type, status, city } = { ...clientFilterDefaults, ...filters };
  const text = trim(term).toLowerCase();
  const numeric = digits(term);

  return rows.filter((row) => {
    if (type !== "todos" && row.type !== type) return false;
    if (status !== "todos" && row.status !== status) return false;
    if (city !== "todas" && row.city !== city) return false;
    if (!text) return true;

    const haystack = [row.name, row.company, row.email, row.city, row.district]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (haystack.includes(text)) return true;

    if (numeric.length >= 3) {
      return [row.cpf, row.phone, row.whatsapp, row.cep].some((value) => digits(value).includes(numeric));
    }
    return false;
  });
}

export const clientSorts = {
  recentes: {
    label: "Mais recentes",
    compare: (a, b) => new Date(b.createdAt ?? 0) - new Date(a.createdAt ?? 0),
  },
  nome: {
    label: "Nome (A–Z)",
    compare: (a, b) => String(a.name).localeCompare(String(b.name), "pt-BR"),
  },
  cidade: {
    label: "Cidade",
    compare: (a, b) =>
      String(a.city).localeCompare(String(b.city), "pt-BR") ||
      String(a.name).localeCompare(String(b.name), "pt-BR"),
  },
};

export function sortClients(rows, key) {
  const sort = clientSorts[key] ?? clientSorts.recentes;
  return [...rows].sort(sort.compare);
}

/** Cidades presentes na base, para montar o filtro sem lista fixa. */
export function cityOptions(rows) {
  return [...new Set(rows.map((row) => row.city).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
}

/* ------------------------------ aniversários ------------------------------ */

/**
 * Dia, mês e ano de uma data "YYYY-MM-DD" lida como texto.
 *
 * De propósito não passa pelo construtor Date: "1988-01-01" seria meia-noite
 * UTC e, no horário de Brasília, cairia em 31/12/1987 — o aniversário mudaria
 * de mês. Comparar números extraídos da string não tem esse risco.
 */
export function birthParts(birthDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(birthDate ?? ""));
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

/**
 * Clientes que fazem aniversário no mês de referência, do dia 1 ao 31.
 *
 * Inclui inativos: um aniversário é justamente uma boa razão para retomar
 * contato com quem parou de aparecer. A tela marca quem está inativo.
 */
export function birthdaysInMonth(rows, reference = new Date()) {
  const month = reference.getMonth() + 1;
  const todayDay = reference.getDate();
  const year = reference.getFullYear();

  return rows
    .map((row) => ({ row, parts: birthParts(row.birthDate) }))
    .filter(({ parts }) => parts?.month === month)
    .map(({ row, parts }) => ({
      ...row,
      birthDay: parts.day,
      turningAge: parts.year ? year - parts.year : null,
      isToday: parts.day === todayDay,
      alreadyPassed: parts.day < todayDay,
    }))
    .sort((a, b) => a.birthDay - b.birthDay);
}

/** Atalho para as telas: busca a base e já devolve os aniversariantes do mês. */
export async function listBirthdaysOfMonth(reference = new Date()) {
  return birthdaysInMonth(await clientsRepo.list(), reference);
}

/** O aniversário é hoje? Usado para destacar a ficha e sugerir a felicitação. */
export function isBirthdayToday(client, reference = new Date()) {
  const parts = birthParts(client?.birthDate);
  return Boolean(
    parts && parts.month === reference.getMonth() + 1 && parts.day === reference.getDate(),
  );
}
