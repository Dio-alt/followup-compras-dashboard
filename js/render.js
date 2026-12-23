/**
 * Renderização: transforma estado em HTML e desenha os gráficos em canvas.
 * As funções `montar*Html` são puras e testáveis; as `renderizar*`
 * apenas aplicam o resultado nos elementos recebidos.
 */

import { ETAPAS, ETAPAS_FUNIL, ETAPA_POR_ID, STATUS_PRAZO } from "./dados.js";
import { statusPrazo } from "./estado.js";
import {
  escaparHtml,
  formatarData,
  formatarMoeda,
  limitar,
  pluralizar,
} from "./utils.js";

const ROTULOS_CURTOS = {
  aberta: "Aberta",
  aprovacao: "Aprovação",
  pedido: "Pedido",
  entregue: "Entregue",
  cancelada: "Cancelada",
};

/* ---------------- Indicadores ---------------- */

export function renderizarIndicadores(elementos, indicadores) {
  elementos.total.textContent = String(indicadores.total);
  elementos.emAndamento.textContent = String(indicadores.emAndamento);
  elementos.vencidas.textContent = String(indicadores.vencidas);
  elementos.vencendo.textContent = String(indicadores.vencendo);
  elementos.valor.textContent = formatarMoeda(indicadores.valorEmAndamento);
  elementos.entregues.textContent = String(indicadores.entregues);
}

/* ---------------- Funil ---------------- */

export function montarFunilHtml(porEtapa, etapaAtiva, total) {
  const maior = Math.max(1, ...ETAPAS_FUNIL.map((etapa) => porEtapa[etapa.id] ?? 0));

  return ETAPAS_FUNIL.map((etapa) => {
    const quantidade = porEtapa[etapa.id] ?? 0;
    const largura = Math.round((quantidade / maior) * 100);
    const percentual = total > 0 ? Math.round((quantidade / total) * 100) : 0;
    const ativa = etapaAtiva === etapa.id;

    return `
      <button type="button" class="funnel-step${ativa ? " is-active" : ""}"
        data-etapa="${etapa.id}" aria-pressed="${ativa}"
        aria-label="Filtrar por ${escaparHtml(etapa.rotulo)}: ${quantidade} ${pluralizar(quantidade, "requisição", "requisições")}">
        <span class="funnel-step-top">
          <span class="funnel-step-name">${escaparHtml(etapa.rotulo)}</span>
          <span class="funnel-step-count">${quantidade}</span>
        </span>
        <span class="funnel-track" aria-hidden="true">
          <span class="funnel-bar stage-${etapa.id}" style="width: ${largura}%"></span>
        </span>
        <span class="funnel-step-meta">${percentual}% do total</span>
      </button>`;
  }).join("");
}

export function renderizarFunil(elementos, indicadores, etapaAtiva) {
  elementos.funil.innerHTML = montarFunilHtml(
    indicadores.porEtapa,
    etapaAtiva,
    indicadores.total,
  );
  const canceladas = indicadores.canceladas;
  elementos.notaCanceladas.textContent =
    canceladas > 0
      ? `${canceladas} ${pluralizar(canceladas, "cancelada", "canceladas")} fora do funil`
      : "Nenhuma requisição cancelada";
}

/* ---------------- Tabela ---------------- */

function montarAcoesHtml(requisicao) {
  const etapa = ETAPA_POR_ID[requisicao.etapa];
  const id = escaparHtml(requisicao.id);
  const codigo = escaparHtml(requisicao.codigo);

  const avancar = etapa.final
    ? `<button type="button" class="btn btn-small btn-advance" disabled
         aria-label="${codigo} já está em etapa final">Avançar</button>`
    : `<button type="button" class="btn btn-small btn-advance"
         data-action="avancar" data-id="${id}"
         aria-label="Avançar etapa de ${codigo}">Avançar</button>`;

  const cancelar = etapa.final
    ? ""
    : `<button type="button" class="btn btn-small btn-cancel"
         data-action="cancelar" data-id="${id}"
         aria-label="Cancelar ${codigo}">Cancelar</button>`;

  const excluir = `<button type="button" class="btn btn-small btn-delete"
      data-action="excluir" data-id="${id}"
      aria-label="Excluir ${codigo}">Excluir</button>`;

  return `<div class="row-actions">${avancar}${cancelar}${excluir}</div>`;
}

export function montarLinhasTabelaHtml(requisicoes, hoje) {
  return requisicoes
    .map((requisicao) => {
      const etapa = ETAPA_POR_ID[requisicao.etapa];
      const prazo = statusPrazo(requisicao, hoje);

      return `
        <tr>
          <td>
            <span class="req-code">${escaparHtml(requisicao.codigo)}</span>
            <span class="cell-sub req-item">${escaparHtml(requisicao.item)}</span>
            <span class="cell-sub">${escaparHtml(requisicao.categoria)} · aberta em ${formatarData(requisicao.dataAbertura)}</span>
          </td>
          <td>
            ${escaparHtml(requisicao.fornecedor)}
            <span class="cell-sub">${escaparHtml(requisicao.departamento)}</span>
          </td>
          <td class="cell-money">${formatarMoeda(requisicao.valor)}</td>
          <td class="cell-date">
            ${formatarData(requisicao.prazo)}
            <span class="cell-sub">
              <span class="deadline deadline-${prazo.id}">${escaparHtml(prazo.descricao)}</span>
            </span>
          </td>
          <td><span class="badge badge-${requisicao.etapa}">${escaparHtml(etapa.rotulo)}</span></td>
          <td>${montarAcoesHtml(requisicao)}</td>
        </tr>`;
    })
    .join("");
}

export function renderizarTabela(elementos, filtradas, totalGeral, hoje) {
  elementos.corpo.innerHTML = montarLinhasTabelaHtml(filtradas, hoje);
  elementos.vazio.hidden = filtradas.length > 0;
  elementos.vazio.textContent =
    totalGeral === 0
      ? "Nenhuma requisição cadastrada. Adicione uma pelo formulário ou restaure os exemplos."
      : "Nenhuma requisição encontrada com os filtros atuais.";
  elementos.contagem.textContent =
    totalGeral === 0
      ? "Nenhum registro."
      : `Exibindo ${filtradas.length} de ${totalGeral} ${pluralizar(totalGeral, "requisição", "requisições")}.`;
}

/* ---------------- Legendas ---------------- */

export function montarLegendaHtml(itens) {
  return itens
    .map(
      (item) => `
        <li>
          <span class="legend-swatch" style="background: ${item.cor}" aria-hidden="true"></span>
          ${escaparHtml(item.rotulo)} <strong>${item.quantidade}</strong>
        </li>`,
    )
    .join("");
}

/* ---------------- Gráficos em canvas ---------------- */

function prepararCanvas(canvas) {
  const largura = canvas.clientWidth || 520;
  const altura = canvas.clientHeight || 240;
  const proporcao = globalThis.devicePixelRatio || 1;

  canvas.width = Math.round(largura * proporcao);
  canvas.height = Math.round(altura * proporcao);

  const ctx = canvas.getContext("2d");
  ctx.setTransform(proporcao, 0, 0, proporcao, 0, 0);
  ctx.clearRect(0, 0, largura, altura);
  return { ctx, largura, altura };
}

function desenharSemDados(ctx, largura, altura) {
  ctx.fillStyle = "#667487";
  ctx.font = "600 14px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("Sem dados para exibir", largura / 2, altura / 2);
}

export function desenharGraficoBarras(canvas, itens) {
  const { ctx, largura, altura } = prepararCanvas(canvas);
  const total = itens.reduce((soma, item) => soma + item.quantidade, 0);
  if (total === 0) {
    desenharSemDados(ctx, largura, altura);
    return;
  }

  const margem = { topo: 26, direita: 12, baixo: 34, esquerda: 34 };
  const areaLargura = largura - margem.esquerda - margem.direita;
  const areaAltura = altura - margem.topo - margem.baixo;
  const maior = Math.max(...itens.map((item) => item.quantidade), 1);
  const passoGrade = Math.max(1, Math.ceil(maior / 4));

  ctx.font = "12px 'Segoe UI', system-ui, sans-serif";
  ctx.textBaseline = "middle";

  // Linhas de grade e eixo de valores.
  for (let valor = 0; valor <= maior; valor += passoGrade) {
    const y = margem.topo + areaAltura - (valor / maior) * areaAltura;
    ctx.strokeStyle = "#e3e9f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(margem.esquerda, y);
    ctx.lineTo(margem.esquerda + areaLargura, y);
    ctx.stroke();

    ctx.fillStyle = "#667487";
    ctx.textAlign = "right";
    ctx.fillText(String(valor), margem.esquerda - 8, y);
  }

  const faixa = areaLargura / itens.length;
  const larguraBarra = limitar(faixa * 0.55, 18, 64);

  itens.forEach((item, indice) => {
    const alturaBarra = (item.quantidade / maior) * areaAltura;
    const x = margem.esquerda + faixa * indice + (faixa - larguraBarra) / 2;
    const y = margem.topo + areaAltura - alturaBarra;

    ctx.fillStyle = item.cor;
    ctx.fillRect(x, y, larguraBarra, Math.max(alturaBarra, item.quantidade > 0 ? 3 : 0));

    ctx.fillStyle = "#17202b";
    ctx.font = "700 13px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(item.quantidade), x + larguraBarra / 2, y - 11);

    ctx.fillStyle = "#667487";
    ctx.font = "12px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(item.rotuloCurto, x + larguraBarra / 2, altura - margem.baixo + 16);
  });
}

export function desenharGraficoRosca(canvas, itens) {
  const { ctx, largura, altura } = prepararCanvas(canvas);
  const total = itens.reduce((soma, item) => soma + item.quantidade, 0);
  const centroX = largura / 2;
  const centroY = altura / 2;
  const raio = Math.min(largura, altura) / 2 - 18;
  const espessura = Math.max(26, raio * 0.38);

  if (total === 0) {
    ctx.strokeStyle = "#d9e0e8";
    ctx.lineWidth = espessura;
    ctx.beginPath();
    ctx.arc(centroX, centroY, raio - espessura / 2, 0, Math.PI * 2);
    ctx.stroke();
    desenharSemDados(ctx, largura, altura);
    return;
  }

  let anguloInicial = -Math.PI / 2;
  for (const item of itens) {
    if (item.quantidade === 0) continue;
    const varredura = (item.quantidade / total) * Math.PI * 2;
    ctx.strokeStyle = item.cor;
    ctx.lineWidth = espessura;
    ctx.beginPath();
    // Pequeno respiro entre fatias quando há mais de uma.
    const respiro = itens.filter((i) => i.quantidade > 0).length > 1 ? 0.02 : 0;
    ctx.arc(
      centroX,
      centroY,
      raio - espessura / 2,
      anguloInicial + respiro,
      anguloInicial + varredura - respiro,
    );
    ctx.stroke();
    anguloInicial += varredura;
  }

  ctx.fillStyle = "#16324f";
  ctx.font = "800 30px 'Segoe UI', system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(total), centroX, centroY - 10);

  ctx.fillStyle = "#667487";
  ctx.font = "12px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(
    pluralizar(total, "requisição", "requisições"),
    centroX,
    centroY + 18,
  );
}

export function renderizarGraficos(elementos, indicadores) {
  const itensEtapas = ETAPAS.map((etapa) => ({
    rotulo: etapa.rotulo,
    rotuloCurto: ROTULOS_CURTOS[etapa.id],
    cor: etapa.cor,
    quantidade: indicadores.porEtapa[etapa.id] ?? 0,
  }));
  const itensPrazos = STATUS_PRAZO.map((status) => ({
    rotulo: status.rotulo,
    cor: status.cor,
    quantidade: indicadores.porPrazo[status.id] ?? 0,
  }));

  desenharGraficoBarras(elementos.graficoEtapas, itensEtapas);
  desenharGraficoRosca(elementos.graficoPrazos, itensPrazos);
  elementos.legendaEtapas.innerHTML = montarLegendaHtml(itensEtapas);
  elementos.legendaPrazos.innerHTML = montarLegendaHtml(itensPrazos);
}
