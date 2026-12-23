import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { criarRequisicoesExemplo, ETAPAS_FUNIL } from "../js/dados.js";
import {
  adicionarRequisicao,
  avancarEtapa,
  calcularIndicadores,
  cancelarRequisicao,
  carregarRequisicoes,
  filtrarRequisicoes,
  proximoCodigo,
  removerRequisicao,
  restaurarExemplos,
  salvarRequisicoes,
  statusPrazo,
  validarNovaRequisicao,
} from "../js/estado.js";
import {
  desenharGraficoBarras,
  desenharGraficoRosca,
  montarFunilHtml,
  montarLegendaHtml,
  montarLinhasTabelaHtml,
  renderizarIndicadores,
  renderizarTabela,
} from "../js/render.js";
import {
  analisarDataISO,
  diferencaEmDias,
  escaparHtml,
  formatarData,
  formatarMoeda,
  normalizarTexto,
  somarDiasISO,
} from "../js/utils.js";

const REFERENCIA = new Date(2026, 11, 21); // 21/12/2026, data fixa p/ os testes.
const HOJE = "2026-12-21";
const exemplos = () => criarRequisicoesExemplo(REFERENCIA);

function armazenamentoFalso(inicial = {}) {
  const dados = new Map(Object.entries(inicial));
  return {
    getItem: (chave) => (dados.has(chave) ? dados.get(chave) : null),
    setItem: (chave, valor) => dados.set(chave, String(valor)),
    dados,
  };
}

/* ---------------- utils ---------------- */

test("utils: moeda e data formatadas em pt-BR", () => {
  assert.match(formatarMoeda(1234.5), /R\$\s?1\.234,50/);
  assert.equal(formatarData("2026-12-21"), "21/12/2026");
  assert.equal(formatarData("inválida"), "—");
});

test("utils: datas ISO válidas, inválidas e aritmética de dias", () => {
  assert.ok(analisarDataISO("2026-02-28"));
  assert.equal(analisarDataISO("2026-02-31"), null);
  assert.equal(analisarDataISO("21/12/2026"), null);
  assert.equal(somarDiasISO("2026-12-30", 3), "2027-01-02");
  assert.equal(somarDiasISO("2026-12-21", -5), "2026-12-16");
  assert.equal(diferencaEmDias(HOJE, "2026-12-24"), 3);
  assert.equal(diferencaEmDias(HOJE, "2026-12-19"), -2);
});

test("utils: normalização para busca e escape de HTML", () => {
  assert.equal(normalizarTexto("  Em Aprovação "), "em aprovacao");
  assert.equal(
    escaparHtml('<script>alert("x")</script>'),
    "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;",
  );
});

/* ---------------- dados de exemplo ---------------- */

test("dados: base fictícia rotulada, com as cinco etapas", () => {
  const lista = exemplos();
  assert.equal(lista.length, 12);
  for (const requisicao of lista) {
    assert.match(requisicao.item, /\(exemplo\)$/);
    assert.match(requisicao.fornecedor, /^Fornecedor Exemplo /);
  }
  const indicadores = calcularIndicadores(lista, HOJE);
  assert.deepEqual(indicadores.porEtapa, {
    aberta: 3,
    aprovacao: 3,
    pedido: 3,
    entregue: 2,
    cancelada: 1,
  });
  // Datas relativas à referência: REQ-003 venceu há 2 dias.
  assert.equal(lista.find((r) => r.codigo === "REQ-003").prazo, "2026-12-19");
  assert.equal(ETAPAS_FUNIL.length, 4);
});

/* ---------------- status de prazo e indicadores ---------------- */

test("prazo: vencido, vencendo, no prazo e encerrado", () => {
  const base = exemplos()[1]; // REQ-002, aberta
  assert.equal(statusPrazo({ ...base, prazo: "2026-12-18" }, HOJE).id, "vencido");
  assert.equal(
    statusPrazo({ ...base, prazo: "2026-12-18" }, HOJE).descricao,
    "Vencido há 3 dias",
  );
  assert.equal(statusPrazo({ ...base, prazo: HOJE }, HOJE).descricao, "Vence hoje");
  assert.equal(
    statusPrazo({ ...base, prazo: "2026-12-22" }, HOJE).descricao,
    "Vence amanhã",
  );
  assert.equal(statusPrazo({ ...base, prazo: "2026-12-24" }, HOJE).id, "vencendo");
  assert.equal(statusPrazo({ ...base, prazo: "2026-12-25" }, HOJE).id, "no-prazo");
  assert.equal(
    statusPrazo({ ...base, etapa: "entregue", prazo: "2026-12-01" }, HOJE).descricao,
    "Concluído",
  );
  assert.equal(
    statusPrazo({ ...base, etapa: "cancelada", prazo: "2026-12-01" }, HOJE).descricao,
    "Cancelado",
  );
});

test("indicadores: totais, atrasos e valor em andamento", () => {
  const indicadores = calcularIndicadores(exemplos(), HOJE);
  assert.equal(indicadores.total, 12);
  assert.equal(indicadores.emAndamento, 9);
  assert.equal(indicadores.vencidas, 3);
  assert.equal(indicadores.vencendo, 3);
  assert.equal(indicadores.entregues, 2);
  assert.equal(indicadores.canceladas, 1);
  assert.equal(indicadores.valorEmAndamento, 48101.4);
  assert.deepEqual(indicadores.porPrazo, {
    "no-prazo": 3,
    vencendo: 3,
    vencido: 3,
    encerrado: 3,
  });
});

/* ---------------- busca e filtros ---------------- */

test("filtros: busca sem acento, etapa, prazo e combinação", () => {
  const lista = exemplos();
  const semFiltro = { busca: "", etapa: "todas", prazo: "todos" };

  assert.equal(filtrarRequisicoes(lista, semFiltro, HOJE).length, 12);
  assert.equal(
    filtrarRequisicoes(lista, { ...semFiltro, busca: "aprovacao" }, HOJE).length,
    3,
  );
  assert.equal(
    filtrarRequisicoes(lista, { ...semFiltro, busca: "fornecedor exemplo alfa" }, HOJE)
      .length,
    2,
  );
  assert.equal(
    filtrarRequisicoes(lista, { ...semFiltro, etapa: "pedido" }, HOJE).length,
    3,
  );
  assert.equal(
    filtrarRequisicoes(lista, { ...semFiltro, prazo: "vencido" }, HOJE).length,
    3,
  );
  assert.equal(
    filtrarRequisicoes(
      lista,
      { busca: "manutenção", etapa: "aprovacao", prazo: "vencido" },
      HOJE,
    ).length,
    1,
  );
  assert.equal(
    filtrarRequisicoes(lista, { ...semFiltro, busca: "inexistente" }, HOJE).length,
    0,
  );
});

test("filtros: ordenação por urgência, encerradas por último", () => {
  const ordenadas = filtrarRequisicoes(
    exemplos(),
    { busca: "", etapa: "todas", prazo: "todos" },
    HOJE,
  );
  assert.equal(ordenadas[0].codigo, "REQ-004"); // vencida há mais tempo
  assert.equal(ordenadas.at(-1).codigo, "REQ-011"); // cancelada, no fim
});

/* ---------------- validação e criação ---------------- */

const ENTRADA_VALIDA = {
  item: "Cadeiras de escritório (exemplo)",
  categoria: "Material de escritório",
  departamento: "Administrativo",
  fornecedor: "Fornecedor Exemplo Teste",
  valor: "1500,50",
  prazo: "2026-12-28",
  etapa: "aberta",
};

test("validação: entrada válida normaliza valor com vírgula", () => {
  const resultado = validarNovaRequisicao(ENTRADA_VALIDA);
  assert.equal(resultado.valido, true);
  assert.equal(resultado.dados.valor, 1500.5);
});

test("validação: erros por campo em entrada inválida", () => {
  const resultado = validarNovaRequisicao({
    item: "ab",
    categoria: "",
    departamento: "",
    fornecedor: "",
    valor: "0",
    prazo: "2026-02-31",
    etapa: "cancelada",
  });
  assert.equal(resultado.valido, false);
  assert.deepEqual(Object.keys(resultado.erros).sort(), [
    "categoria",
    "departamento",
    "etapa",
    "fornecedor",
    "item",
    "prazo",
    "valor",
  ]);
});

test("criação: próximo código sequencial e imutabilidade", () => {
  const lista = exemplos();
  assert.equal(proximoCodigo(lista), "REQ-013");
  const { dados } = validarNovaRequisicao(ENTRADA_VALIDA);
  const resultado = adicionarRequisicao(lista, dados, HOJE);
  assert.equal(resultado.criada.codigo, "REQ-013");
  assert.equal(resultado.criada.dataAbertura, HOJE);
  assert.equal(resultado.requisicoes.length, 13);
  assert.equal(lista.length, 12); // lista original intacta
});

/* ---------------- transições ---------------- */

test("transições: avançar percorre o funil e para na etapa final", () => {
  let lista = exemplos();
  const id = "req-002"; // aberta
  for (const esperada of ["aprovacao", "pedido", "entregue"]) {
    const resultado = avancarEtapa(lista, id);
    lista = resultado.requisicoes;
    assert.equal(resultado.atualizada.etapa, esperada);
  }
  assert.equal(avancarEtapa(lista, id).atualizada, null);
  assert.equal(avancarEtapa(lista, "nao-existe").atualizada, null);
});

test("transições: cancelar e excluir respeitam etapas finais", () => {
  const lista = exemplos();
  const cancelamento = cancelarRequisicao(lista, "req-001");
  assert.equal(cancelamento.atualizada.etapa, "cancelada");
  assert.equal(cancelarRequisicao(lista, "req-005").atualizada, null); // entregue

  const remocao = removerRequisicao(lista, "req-001");
  assert.equal(remocao.removida.codigo, "REQ-001");
  assert.equal(remocao.requisicoes.length, 11);
  assert.equal(removerRequisicao(lista, "nao-existe").removida, null);
});

/* ---------------- persistência ---------------- */

test("persistência: salvar e recarregar mantém os dados", () => {
  const armazenamento = armazenamentoFalso();
  const lista = exemplos();
  assert.equal(salvarRequisicoes(lista, armazenamento), true);
  assert.deepEqual(carregarRequisicoes(armazenamento, REFERENCIA), lista);
});

test("persistência: primeiro acesso e dado corrompido usam exemplos", () => {
  assert.equal(carregarRequisicoes(armazenamentoFalso(), REFERENCIA).length, 12);
  const corrompido = armazenamentoFalso({
    "followup-compras-dashboard:v1": "{json quebrado",
  });
  assert.equal(carregarRequisicoes(corrompido, REFERENCIA).length, 12);
});

test("persistência: lista vazia salva é respeitada e inválidos são descartados", () => {
  const vazio = armazenamentoFalso({ "followup-compras-dashboard:v1": "[]" });
  assert.deepEqual(carregarRequisicoes(vazio, REFERENCIA), []);

  const [valida] = exemplos();
  const misto = armazenamentoFalso({
    "followup-compras-dashboard:v1": JSON.stringify([
      valida,
      valida, // duplicada
      { id: "x", codigo: "REQ-999" }, // incompleta
      { ...valida, id: "req-777", codigo: "REQ-777", etapa: "desconhecida" },
    ]),
  });
  const carregadas = carregarRequisicoes(misto, REFERENCIA);
  assert.equal(carregadas.length, 1);
  assert.equal(carregadas[0].codigo, "REQ-001");
});

test("persistência: restaurar exemplos substitui o conteúdo salvo", () => {
  const armazenamento = armazenamentoFalso();
  salvarRequisicoes([], armazenamento);
  const restauradas = restaurarExemplos(armazenamento, REFERENCIA);
  assert.equal(restauradas.length, 12);
  assert.equal(carregarRequisicoes(armazenamento, REFERENCIA).length, 12);
});

/* ---------------- renderização ---------------- */

test("render: funil com contadores, percentuais e etapa ativa", () => {
  const indicadores = calcularIndicadores(exemplos(), HOJE);
  const html = montarFunilHtml(indicadores.porEtapa, "pedido", indicadores.total);
  assert.equal((html.match(/<button/g) ?? []).length, 4);
  assert.match(html, /data-etapa="pedido" aria-pressed="true"/);
  assert.match(html, /25% do total/);
});

test("render: tabela escapa HTML, mostra selos e ações por etapa", () => {
  const [primeira] = exemplos();
  const maliciosa = { ...primeira, item: '<img src=x onerror="alert(1)">' };
  const html = montarLinhasTabelaHtml([maliciosa], HOJE);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
  assert.match(html, /badge-pedido/);
  assert.match(html, /deadline-vencendo/);
  assert.match(html, /data-action="avancar"/);
  assert.match(html, /data-action="cancelar"/);

  const entregue = exemplos().find((r) => r.etapa === "entregue");
  const htmlFinal = montarLinhasTabelaHtml([entregue], HOJE);
  assert.match(htmlFinal, /disabled/);
  assert.doesNotMatch(htmlFinal, /data-action="cancelar"/);
  assert.match(htmlFinal, /Concluído/);
});

test("render: legenda, indicadores e estado vazio da tabela", () => {
  const legenda = montarLegendaHtml([
    { rotulo: "Aberta", cor: "#2f6fb2", quantidade: 3 },
  ]);
  assert.match(legenda, /Aberta <strong>3<\/strong>/);

  const elementos = Object.fromEntries(
    ["total", "emAndamento", "vencidas", "vencendo", "valor", "entregues"].map(
      (nome) => [nome, { textContent: "" }],
    ),
  );
  renderizarIndicadores(elementos, calcularIndicadores(exemplos(), HOJE));
  assert.equal(elementos.total.textContent, "12");
  assert.match(elementos.valor.textContent, /48\.101,40/);

  const tabela = {
    corpo: { innerHTML: "x" },
    vazio: { hidden: true, textContent: "" },
    contagem: { textContent: "" },
  };
  renderizarTabela(tabela, [], 0, HOJE);
  assert.equal(tabela.vazio.hidden, false);
  assert.match(tabela.vazio.textContent, /Nenhuma requisição cadastrada/);
  renderizarTabela(tabela, [], 12, HOJE);
  assert.match(tabela.vazio.textContent, /filtros atuais/);
  assert.equal(tabela.contagem.textContent, "Exibindo 0 de 12 requisições.");
});

/* ---------------- gráficos ---------------- */

function canvasFalso() {
  const chamadas = { fillRect: 0, arc: 0, textos: [] };
  const ctx = {
    setTransform() {},
    clearRect() {},
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    fillRect() {
      chamadas.fillRect += 1;
    },
    arc() {
      chamadas.arc += 1;
    },
    fillText(texto) {
      chamadas.textos.push(String(texto));
    },
  };
  return {
    canvas: { clientWidth: 520, clientHeight: 240, getContext: () => ctx },
    chamadas,
  };
}

test("gráficos: barras e rosca desenham valores e tratam lista vazia", () => {
  const itens = [
    { rotuloCurto: "Aberta", cor: "#2f6fb2", quantidade: 3 },
    { rotuloCurto: "Pedido", cor: "#177e89", quantidade: 1 },
  ];

  const barras = canvasFalso();
  desenharGraficoBarras(barras.canvas, itens);
  assert.equal(barras.chamadas.fillRect, 2);
  assert.ok(barras.chamadas.textos.includes("Aberta"));

  const rosca = canvasFalso();
  desenharGraficoRosca(rosca.canvas, itens);
  assert.equal(rosca.chamadas.arc, 2);
  assert.ok(rosca.chamadas.textos.includes("4"));

  const vazio = canvasFalso();
  desenharGraficoBarras(vazio.canvas, [{ ...itens[0], quantidade: 0 }]);
  assert.ok(vazio.chamadas.textos.includes("Sem dados para exibir"));
});

/* ---------------- estrutura da página ---------------- */

test("página: IDs usados pelo app existem e script é módulo", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");

  const idsHtml = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const idsApp = [...app.matchAll(/elemento\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.ok(idsApp.length >= 20);
  for (const id of idsApp) {
    assert.ok(idsHtml.has(id), `ID #${id} usado no app.js não existe no HTML`);
  }
  assert.match(html, /<script type="module" src="app\.js"><\/script>/);
  assert.match(html, /dados 100% fictícios/i);
});

test("página: interface sem emojis", () => {
  const arquivos = ["../index.html", "../style.css", "../app.js", "../js/dados.js", "../js/estado.js", "../js/render.js", "../js/utils.js"];
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const arquivo of arquivos) {
    const conteudo = readFileSync(new URL(arquivo, import.meta.url), "utf8");
    assert.doesNotMatch(conteudo, emoji, `${arquivo} contém emoji`);
  }
});
