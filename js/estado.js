/**
 * Estado e regras de negócio do painel.
 * As funções são puras (recebem e devolvem dados, sem tocar no DOM),
 * o que permite testá-las isoladamente em Node.
 */

import {
  ETAPAS,
  ETAPA_POR_ID,
  JANELA_VENCIMENTO_DIAS,
  PROXIMA_ETAPA,
  STATUS_PRAZO,
  criarRequisicoesExemplo,
} from "./dados.js";
import {
  analisarDataISO,
  diferencaEmDias,
  hojeISO,
  normalizarTexto,
  pluralizar,
} from "./utils.js";

export const CHAVE_ARMAZENAMENTO = "followup-compras-dashboard:v1";

const VALOR_MAXIMO = 10_000_000;
const ETAPAS_INICIAIS = ["aberta", "aprovacao", "pedido", "entregue"];

/* ---------------- Persistência ---------------- */

function armazenamentoPadrao() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // localStorage pode lançar em contextos restritos.
  }
}

function sanitizarRequisicao(bruta) {
  if (!bruta || typeof bruta !== "object") return null;

  const texto = (valor) => (typeof valor === "string" ? valor.trim() : "");
  const requisicao = {
    id: texto(bruta.id),
    codigo: texto(bruta.codigo),
    item: texto(bruta.item),
    categoria: texto(bruta.categoria) || "Outros",
    fornecedor: texto(bruta.fornecedor),
    departamento: texto(bruta.departamento) || "Operações",
    valor: Number(bruta.valor),
    etapa: texto(bruta.etapa),
    dataAbertura: texto(bruta.dataAbertura),
    prazo: texto(bruta.prazo),
  };

  const valida =
    requisicao.id &&
    requisicao.codigo &&
    requisicao.item &&
    requisicao.fornecedor &&
    Number.isFinite(requisicao.valor) &&
    requisicao.valor >= 0 &&
    ETAPA_POR_ID[requisicao.etapa] &&
    analisarDataISO(requisicao.dataAbertura) &&
    analisarDataISO(requisicao.prazo);

  return valida ? requisicao : null;
}

/**
 * Carrega as requisições salvas. Sem nada salvo (primeiro acesso),
 * devolve a base de exemplos. Uma lista vazia salva é respeitada:
 * significa que a pessoa excluiu tudo de propósito.
 */
export function carregarRequisicoes(
  armazenamento = armazenamentoPadrao(),
  referencia = new Date(),
) {
  if (!armazenamento) return criarRequisicoesExemplo(referencia);

  try {
    const salvo = armazenamento.getItem(CHAVE_ARMAZENAMENTO);
    if (salvo === null) return criarRequisicoesExemplo(referencia);

    const lista = JSON.parse(salvo);
    if (!Array.isArray(lista)) return criarRequisicoesExemplo(referencia);

    const idsVistos = new Set();
    return lista
      .map(sanitizarRequisicao)
      .filter((requisicao) => {
        if (!requisicao || idsVistos.has(requisicao.id)) return false;
        idsVistos.add(requisicao.id);
        return true;
      });
  } catch {
    return criarRequisicoesExemplo(referencia);
  }
}

export function salvarRequisicoes(
  requisicoes,
  armazenamento = armazenamentoPadrao(),
) {
  if (!armazenamento) return false;
  try {
    armazenamento.setItem(CHAVE_ARMAZENAMENTO, JSON.stringify(requisicoes));
    return true;
  } catch {
    return false; // Cota cheia ou armazenamento indisponível: o painel segue em memória.
  }
}

export function restaurarExemplos(
  armazenamento = armazenamentoPadrao(),
  referencia = new Date(),
) {
  const exemplos = criarRequisicoesExemplo(referencia);
  salvarRequisicoes(exemplos, armazenamento);
  return exemplos;
}

/* ---------------- Prazo ---------------- */

/**
 * Classifica o prazo de uma requisição em relação a hoje.
 * Devolve também a descrição pronta para o selo na tabela.
 */
export function statusPrazo(requisicao, hoje = hojeISO()) {
  if (ETAPA_POR_ID[requisicao.etapa]?.final) {
    return {
      id: "encerrado",
      diasRestantes: null,
      descricao: requisicao.etapa === "entregue" ? "Concluído" : "Cancelado",
    };
  }

  const diasRestantes = diferencaEmDias(hoje, requisicao.prazo);
  if (diasRestantes === null) {
    return { id: "encerrado", diasRestantes: null, descricao: "Sem prazo" };
  }

  if (diasRestantes < 0) {
    const atraso = Math.abs(diasRestantes);
    return {
      id: "vencido",
      diasRestantes,
      descricao: `Vencido há ${atraso} ${pluralizar(atraso, "dia", "dias")}`,
    };
  }

  if (diasRestantes <= JANELA_VENCIMENTO_DIAS) {
    const descricao =
      diasRestantes === 0
        ? "Vence hoje"
        : diasRestantes === 1
          ? "Vence amanhã"
          : `Vence em ${diasRestantes} dias`;
    return { id: "vencendo", diasRestantes, descricao };
  }

  return {
    id: "no-prazo",
    diasRestantes,
    descricao: `No prazo · ${diasRestantes} dias`,
  };
}

/* ---------------- Indicadores e contagens ---------------- */

export function contarPorEtapa(requisicoes) {
  const contagem = Object.fromEntries(ETAPAS.map((etapa) => [etapa.id, 0]));
  for (const requisicao of requisicoes) {
    if (requisicao.etapa in contagem) contagem[requisicao.etapa] += 1;
  }
  return contagem;
}

export function contarPorStatusPrazo(requisicoes, hoje = hojeISO()) {
  const contagem = Object.fromEntries(STATUS_PRAZO.map((s) => [s.id, 0]));
  for (const requisicao of requisicoes) {
    contagem[statusPrazo(requisicao, hoje).id] += 1;
  }
  return contagem;
}

export function calcularIndicadores(requisicoes, hoje = hojeISO()) {
  const porEtapa = contarPorEtapa(requisicoes);
  const porPrazo = contarPorStatusPrazo(requisicoes, hoje);
  const ativas = requisicoes.filter(
    (requisicao) => !ETAPA_POR_ID[requisicao.etapa]?.final,
  );

  return {
    total: requisicoes.length,
    emAndamento: ativas.length,
    vencidas: porPrazo.vencido,
    vencendo: porPrazo.vencendo,
    valorEmAndamento: ativas.reduce((soma, r) => soma + r.valor, 0),
    entregues: porEtapa.entregue,
    canceladas: porEtapa.cancelada,
    porEtapa,
    porPrazo,
  };
}

/* ---------------- Busca e filtros ---------------- */

/**
 * Aplica busca textual (sem acento), filtro de etapa e filtro de prazo.
 * Ordena por urgência: ativas primeiro, prazo mais próximo no topo.
 */
export function filtrarRequisicoes(requisicoes, filtros, hoje = hojeISO()) {
  const busca = normalizarTexto(filtros.busca);

  return requisicoes
    .filter((requisicao) => {
      if (filtros.etapa !== "todas" && requisicao.etapa !== filtros.etapa) {
        return false;
      }
      if (
        filtros.prazo !== "todos" &&
        statusPrazo(requisicao, hoje).id !== filtros.prazo
      ) {
        return false;
      }
      if (!busca) return true;

      const textoBuscavel = normalizarTexto(
        [
          requisicao.codigo,
          requisicao.item,
          requisicao.categoria,
          requisicao.fornecedor,
          requisicao.departamento,
          ETAPA_POR_ID[requisicao.etapa]?.rotulo ?? "",
        ].join(" "),
      );
      return textoBuscavel.includes(busca);
    })
    .sort((a, b) => {
      const aFinal = ETAPA_POR_ID[a.etapa]?.final ? 1 : 0;
      const bFinal = ETAPA_POR_ID[b.etapa]?.final ? 1 : 0;
      if (aFinal !== bFinal) return aFinal - bFinal;
      if (a.prazo !== b.prazo) return a.prazo < b.prazo ? -1 : 1;
      return a.codigo.localeCompare(b.codigo);
    });
}

/* ---------------- Validação e criação ---------------- */

/**
 * Valida a entrada bruta do formulário.
 * Devolve { valido, erros: { campo: mensagem }, dados } com os dados
 * já normalizados quando válidos.
 */
export function validarNovaRequisicao(entrada) {
  const erros = {};
  const item = String(entrada.item ?? "").trim();
  const fornecedor = String(entrada.fornecedor ?? "").trim();
  const categoria = String(entrada.categoria ?? "").trim();
  const departamento = String(entrada.departamento ?? "").trim();
  const valor = Number(String(entrada.valor ?? "").replace(",", "."));
  const prazo = String(entrada.prazo ?? "").trim();
  const etapa = String(entrada.etapa ?? "aberta").trim();

  if (item.length < 3) erros.item = "Descreva o item ou serviço (mínimo de 3 caracteres).";
  if (item.length > 90) erros.item = "A descrição deve ter no máximo 90 caracteres.";
  if (fornecedor.length < 3) erros.fornecedor = "Informe o fornecedor fictício.";
  if (fornecedor.length > 70) erros.fornecedor = "O fornecedor deve ter no máximo 70 caracteres.";
  if (!categoria) erros.categoria = "Selecione uma categoria.";
  if (!departamento) erros.departamento = "Selecione um departamento.";
  if (!Number.isFinite(valor) || valor <= 0) {
    erros.valor = "Informe um valor estimado maior que zero.";
  } else if (valor > VALOR_MAXIMO) {
    erros.valor = "O valor estimado parece alto demais para este exemplo.";
  }
  if (!analisarDataISO(prazo)) erros.prazo = "Informe um prazo válido.";
  if (!ETAPAS_INICIAIS.includes(etapa)) erros.etapa = "Selecione uma etapa inicial válida.";

  const valido = Object.keys(erros).length === 0;
  return {
    valido,
    erros,
    dados: valido
      ? { item, fornecedor, categoria, departamento, valor, prazo, etapa }
      : null,
  };
}

export function proximoCodigo(requisicoes) {
  const maiorNumero = requisicoes.reduce((maior, requisicao) => {
    const numero = Number(/(\d+)\s*$/.exec(requisicao.codigo)?.[1] ?? 0);
    return Math.max(maior, numero);
  }, 0);
  return `REQ-${String(maiorNumero + 1).padStart(3, "0")}`;
}

export function adicionarRequisicao(requisicoes, dados, hoje = hojeISO()) {
  const codigo = proximoCodigo(requisicoes);
  const criada = {
    id: codigo.toLowerCase(),
    codigo,
    ...dados,
    dataAbertura: hoje,
  };
  return { requisicoes: [...requisicoes, criada], criada };
}

/* ---------------- Transições de etapa ---------------- */

function atualizarEtapa(requisicoes, id, novaEtapa) {
  const atual = requisicoes.find((requisicao) => requisicao.id === id);
  if (!atual || !novaEtapa || atual.etapa === novaEtapa) {
    return { requisicoes, atualizada: null };
  }
  const atualizada = { ...atual, etapa: novaEtapa };
  return {
    requisicoes: requisicoes.map((requisicao) =>
      requisicao.id === id ? atualizada : requisicao,
    ),
    atualizada,
  };
}

export function avancarEtapa(requisicoes, id) {
  const atual = requisicoes.find((requisicao) => requisicao.id === id);
  if (!atual) return { requisicoes, atualizada: null };
  return atualizarEtapa(requisicoes, id, PROXIMA_ETAPA[atual.etapa]);
}

export function cancelarRequisicao(requisicoes, id) {
  const atual = requisicoes.find((requisicao) => requisicao.id === id);
  if (!atual || ETAPA_POR_ID[atual.etapa]?.final) {
    return { requisicoes, atualizada: null };
  }
  return atualizarEtapa(requisicoes, id, "cancelada");
}

export function removerRequisicao(requisicoes, id) {
  const removida = requisicoes.find((requisicao) => requisicao.id === id) ?? null;
  if (!removida) return { requisicoes, removida: null };
  return {
    requisicoes: requisicoes.filter((requisicao) => requisicao.id !== id),
    removida,
  };
}
