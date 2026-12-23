/**
 * Utilidades puras, sem acesso ao DOM.
 * Datas são tratadas no formato ISO local (AAAA-MM-DD) para evitar
 * deslocamentos de fuso ao comparar prazos por dia.
 */

const formatadorMoeda = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

const formatadorData = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function formatarMoeda(valor) {
  const numero = Number(valor);
  return formatadorMoeda.format(Number.isFinite(numero) ? numero : 0);
}

export function formatarData(iso) {
  const data = analisarDataISO(iso);
  return data ? formatadorData.format(data) : "—";
}

/** Converte "AAAA-MM-DD" em Date local à meia-noite, ou null se inválida. */
export function analisarDataISO(iso) {
  if (typeof iso !== "string") return null;
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!partes) return null;

  const [, ano, mes, dia] = partes.map(Number);
  const data = new Date(ano, mes - 1, dia);

  // Rejeita datas que o Date "corrigiria" sozinho, como 2026-02-31.
  const confere =
    data.getFullYear() === ano &&
    data.getMonth() === mes - 1 &&
    data.getDate() === dia;
  return confere ? data : null;
}

export function paraISO(data) {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

export function hojeISO(referencia = new Date()) {
  return paraISO(referencia);
}

export function somarDiasISO(iso, dias) {
  const data = analisarDataISO(iso);
  if (!data) return null;
  data.setDate(data.getDate() + dias);
  return paraISO(data);
}

/** Diferença em dias corridos: positivo quando `fimISO` está no futuro. */
export function diferencaEmDias(inicioISO, fimISO) {
  const inicio = analisarDataISO(inicioISO);
  const fim = analisarDataISO(fimISO);
  if (!inicio || !fim) return null;
  const MS_POR_DIA = 24 * 60 * 60 * 1000;
  return Math.round((fim - inicio) / MS_POR_DIA);
}

/** Minúsculas e sem acentos, para a busca aceitar "aprovacao" e "aprovação". */
export function normalizarTexto(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const ENTIDADES_HTML = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/** Escapa texto digitado pelo usuário antes de entrar em innerHTML. */
export function escaparHtml(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => ENTIDADES_HTML[c]);
}

export function limitar(valor, minimo, maximo) {
  return Math.min(maximo, Math.max(minimo, valor));
}

export function debounce(fn, esperaMs = 150) {
  let temporizador = null;
  return (...args) => {
    clearTimeout(temporizador);
    temporizador = setTimeout(() => fn(...args), esperaMs);
  };
}

export function pluralizar(quantidade, singular, plural) {
  return quantidade === 1 ? singular : plural;
}
