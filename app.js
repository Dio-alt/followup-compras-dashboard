/**
 * Ponto de entrada do painel: liga os elementos da página ao estado
 * e aos módulos de dados, regras e renderização.
 */

import { ETAPA_POR_ID } from "./js/dados.js";
import {
  adicionarRequisicao,
  avancarEtapa,
  calcularIndicadores,
  cancelarRequisicao,
  carregarRequisicoes,
  filtrarRequisicoes,
  removerRequisicao,
  restaurarExemplos,
  salvarRequisicoes,
  validarNovaRequisicao,
} from "./js/estado.js";
import {
  renderizarFunil,
  renderizarGraficos,
  renderizarIndicadores,
  renderizarTabela,
} from "./js/render.js";
import { debounce, hojeISO, somarDiasISO } from "./js/utils.js";

function elemento(id) {
  const encontrado = document.getElementById(id);
  if (!encontrado) throw new Error(`Elemento obrigatório ausente: #${id}`);
  return encontrado;
}

const elementos = {
  restaurar: elemento("restoreBtn"),
  indicadores: {
    total: elemento("kpiTotal"),
    emAndamento: elemento("kpiAndamento"),
    vencidas: elemento("kpiVencidas"),
    vencendo: elemento("kpiVencendo"),
    valor: elemento("kpiValor"),
    entregues: elemento("kpiEntregues"),
  },
  funil: elemento("funnel"),
  notaCanceladas: elemento("cancelledNote"),
  graficos: {
    graficoEtapas: elemento("chartEtapas"),
    graficoPrazos: elemento("chartPrazos"),
    legendaEtapas: elemento("legendEtapas"),
    legendaPrazos: elemento("legendPrazos"),
  },
  tabela: {
    corpo: elemento("requisitionsBody"),
    vazio: elemento("emptyState"),
    contagem: elemento("resultCount"),
  },
  busca: elemento("searchInput"),
  filtroEtapa: elemento("stageFilter"),
  filtroPrazo: elemento("deadlineFilter"),
  formulario: elemento("reqForm"),
  mensagemFormulario: elemento("formMessage"),
  toast: elemento("toast"),
  campos: {
    item: elemento("itemInput"),
    categoria: elemento("categoryInput"),
    departamento: elemento("departmentInput"),
    fornecedor: elemento("supplierInput"),
    valor: elemento("valueInput"),
    prazo: elemento("deadlineInput"),
    etapa: elemento("stageInput"),
  },
};

const estado = {
  requisicoes: carregarRequisicoes(),
  filtros: { busca: "", etapa: "todas", prazo: "todos" },
  ultimosIndicadores: null,
};

let temporizadorToast = null;

function mostrarToast(mensagem) {
  elementos.toast.textContent = mensagem;
  elementos.toast.hidden = false;
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => {
    elementos.toast.hidden = true;
  }, 3400);
}

function renderizarTudo() {
  const hoje = hojeISO();
  const indicadores = calcularIndicadores(estado.requisicoes, hoje);
  estado.ultimosIndicadores = indicadores;

  renderizarIndicadores(elementos.indicadores, indicadores);
  renderizarFunil(
    { funil: elementos.funil, notaCanceladas: elementos.notaCanceladas },
    indicadores,
    estado.filtros.etapa,
  );
  renderizarGraficos(elementos.graficos, indicadores);
  renderizarTabela(
    elementos.tabela,
    filtrarRequisicoes(estado.requisicoes, estado.filtros, hoje),
    estado.requisicoes.length,
    hoje,
  );
}

function aplicarMudanca(novasRequisicoes, mensagem) {
  estado.requisicoes = novasRequisicoes;
  salvarRequisicoes(estado.requisicoes);
  renderizarTudo();
  if (mensagem) mostrarToast(mensagem);
}

function limparFiltros() {
  estado.filtros = { busca: "", etapa: "todas", prazo: "todos" };
  elementos.busca.value = "";
  elementos.filtroEtapa.value = "todas";
  elementos.filtroPrazo.value = "todos";
}

/* ---------------- Filtros e funil ---------------- */

elementos.busca.addEventListener("input", () => {
  estado.filtros.busca = elementos.busca.value;
  renderizarTudo();
});

elementos.filtroEtapa.addEventListener("change", () => {
  estado.filtros.etapa = elementos.filtroEtapa.value;
  renderizarTudo();
});

elementos.filtroPrazo.addEventListener("change", () => {
  estado.filtros.prazo = elementos.filtroPrazo.value;
  renderizarTudo();
});

elementos.funil.addEventListener("click", (evento) => {
  const botao = evento.target.closest("[data-etapa]");
  if (!botao) return;
  const etapa = botao.dataset.etapa;
  // Clicar de novo na etapa ativa limpa o filtro.
  estado.filtros.etapa = estado.filtros.etapa === etapa ? "todas" : etapa;
  elementos.filtroEtapa.value = estado.filtros.etapa;
  renderizarTudo();
});

/* ---------------- Ações da tabela ---------------- */

elementos.tabela.corpo.addEventListener("click", (evento) => {
  const botao = evento.target.closest("[data-action]");
  if (!botao || botao.disabled) return;

  const { action, id } = botao.dataset;
  const requisicao = estado.requisicoes.find((r) => r.id === id);
  if (!requisicao) return;

  if (action === "avancar") {
    const resultado = avancarEtapa(estado.requisicoes, id);
    if (resultado.atualizada) {
      const rotulo = ETAPA_POR_ID[resultado.atualizada.etapa].rotulo;
      aplicarMudanca(
        resultado.requisicoes,
        `${requisicao.codigo} avançou para "${rotulo}".`,
      );
    }
  } else if (action === "cancelar") {
    if (!confirm(`Cancelar a requisição fictícia ${requisicao.codigo}?`)) return;
    const resultado = cancelarRequisicao(estado.requisicoes, id);
    if (resultado.atualizada) {
      aplicarMudanca(resultado.requisicoes, `${requisicao.codigo} foi cancelada.`);
    }
  } else if (action === "excluir") {
    if (!confirm(`Excluir a requisição fictícia ${requisicao.codigo}?`)) return;
    const resultado = removerRequisicao(estado.requisicoes, id);
    if (resultado.removida) {
      aplicarMudanca(resultado.requisicoes, `${requisicao.codigo} foi excluída.`);
    }
  }
});

/* ---------------- Formulário ---------------- */

function limparErrosFormulario() {
  for (const campo of Object.values(elementos.campos)) {
    campo.removeAttribute("aria-invalid");
  }
  elementos.mensagemFormulario.textContent = "";
  elementos.mensagemFormulario.className = "form-message";
}

function definirPrazoPadrao() {
  elementos.campos.prazo.value = somarDiasISO(hojeISO(), 7);
}

elementos.formulario.addEventListener("input", (evento) => {
  evento.target.removeAttribute?.("aria-invalid");
});

elementos.formulario.addEventListener("submit", (evento) => {
  evento.preventDefault();
  limparErrosFormulario();

  const entrada = Object.fromEntries(
    Object.entries(elementos.campos).map(([nome, campo]) => [nome, campo.value]),
  );
  const { valido, erros, dados } = validarNovaRequisicao(entrada);

  if (!valido) {
    const [primeiroCampo, primeiraMensagem] = Object.entries(erros)[0];
    for (const campo of Object.keys(erros)) {
      elementos.campos[campo]?.setAttribute("aria-invalid", "true");
    }
    elementos.mensagemFormulario.textContent = primeiraMensagem;
    elementos.mensagemFormulario.className = "form-message is-error";
    elementos.campos[primeiroCampo]?.focus();
    return;
  }

  const resultado = adicionarRequisicao(estado.requisicoes, dados);
  limparFiltros(); // Garante que a requisição recém-criada fique visível.
  aplicarMudanca(
    resultado.requisicoes,
    `${resultado.criada.codigo} adicionada como exemplo.`,
  );

  elementos.formulario.reset();
  definirPrazoPadrao();
  elementos.mensagemFormulario.textContent =
    `Requisição fictícia ${resultado.criada.codigo} cadastrada com sucesso.`;
  elementos.mensagemFormulario.className = "form-message is-success";
  elementos.campos.item.focus();
});

/* ---------------- Restaurar e redimensionar ---------------- */

elementos.restaurar.addEventListener("click", () => {
  const confirmado = confirm(
    "Restaurar os exemplos? As requisições atuais deste navegador serão substituídas pela base fictícia inicial.",
  );
  if (!confirmado) return;
  limparFiltros();
  aplicarMudanca(restaurarExemplos(), "Exemplos restaurados.");
});

// Canvas não se adapta sozinho: redesenha os gráficos ao mudar a largura.
window.addEventListener(
  "resize",
  debounce(() => {
    if (estado.ultimosIndicadores) {
      renderizarGraficos(elementos.graficos, estado.ultimosIndicadores);
    }
  }, 160),
);

/* ---------------- Inicialização ---------------- */

definirPrazoPadrao();
renderizarTudo();
