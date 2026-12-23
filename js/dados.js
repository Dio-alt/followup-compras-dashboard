/**
 * Definições do domínio e base de exemplos.
 * Todos os registros são fictícios e gerados em relação à data atual,
 * para que os indicadores de prazo façam sentido em qualquer dia.
 */

import { hojeISO, somarDiasISO } from "./utils.js";

export const ETAPAS = [
  { id: "aberta", rotulo: "Aberta", cor: "#2f6fb2", final: false },
  { id: "aprovacao", rotulo: "Em aprovação", cor: "#c47b12", final: false },
  { id: "pedido", rotulo: "Pedido emitido", cor: "#177e89", final: false },
  { id: "entregue", rotulo: "Entregue", cor: "#1e7a3c", final: true },
  { id: "cancelada", rotulo: "Cancelada", cor: "#6b7684", final: true },
];

/** Etapas do fluxo principal, na ordem do funil (cancelada fica fora dele). */
export const ETAPAS_FUNIL = ETAPAS.filter((etapa) => etapa.id !== "cancelada");

export const ETAPA_POR_ID = Object.fromEntries(
  ETAPAS.map((etapa) => [etapa.id, etapa]),
);

/** Próxima etapa ao avançar; etapas finais não avançam. */
export const PROXIMA_ETAPA = {
  aberta: "aprovacao",
  aprovacao: "pedido",
  pedido: "entregue",
  entregue: null,
  cancelada: null,
};

export const STATUS_PRAZO = [
  { id: "no-prazo", rotulo: "No prazo", cor: "#1e7a3c" },
  { id: "vencendo", rotulo: "Vencendo em até 3 dias", cor: "#c47b12" },
  { id: "vencido", rotulo: "Vencido", cor: "#b42318" },
  { id: "encerrado", rotulo: "Encerrado", cor: "#6b7684" },
];

export const STATUS_PRAZO_POR_ID = Object.fromEntries(
  STATUS_PRAZO.map((status) => [status.id, status]),
);

/** Janela, em dias, que classifica um prazo como "vencendo". */
export const JANELA_VENCIMENTO_DIAS = 3;

/**
 * Base inicial de demonstração.
 * `aberturaEmDias`/`prazoEmDias` são deslocamentos relativos a hoje
 * (negativo = passado), convertidos para datas ISO na criação.
 */
const EXEMPLOS = [
  {
    codigo: "REQ-001",
    item: "Notebooks para novos colaboradores (exemplo)",
    categoria: "Equipamentos de TI",
    fornecedor: "Fornecedor Exemplo Alfa",
    departamento: "Tecnologia",
    valor: 18400,
    etapa: "pedido",
    aberturaEmDias: -12,
    prazoEmDias: 2,
  },
  {
    codigo: "REQ-002",
    item: "Material de escritório mensal (exemplo)",
    categoria: "Material de escritório",
    fornecedor: "Fornecedor Exemplo Beta",
    departamento: "Administrativo",
    valor: 1250.9,
    etapa: "aberta",
    aberturaEmDias: -3,
    prazoEmDias: 6,
  },
  {
    codigo: "REQ-003",
    item: "Manutenção preventiva de equipamentos (exemplo)",
    categoria: "Manutenção",
    fornecedor: "Fornecedor Exemplo Gama",
    departamento: "Manutenção",
    valor: 4900,
    etapa: "aprovacao",
    aberturaEmDias: -9,
    prazoEmDias: -2,
  },
  {
    codigo: "REQ-004",
    item: "Licenças de software de produtividade (exemplo)",
    categoria: "Serviços",
    fornecedor: "Fornecedor Exemplo Delta",
    departamento: "Tecnologia",
    valor: 7320,
    etapa: "pedido",
    aberturaEmDias: -15,
    prazoEmDias: -5,
  },
  {
    codigo: "REQ-005",
    item: "Cadeiras ergonômicas (exemplo)",
    categoria: "Material de escritório",
    fornecedor: "Fornecedor Exemplo Épsilon",
    departamento: "Administrativo",
    valor: 9600,
    etapa: "entregue",
    aberturaEmDias: -28,
    prazoEmDias: -10,
  },
  {
    codigo: "REQ-006",
    item: "Frete de amostras comerciais (exemplo)",
    categoria: "Logística",
    fornecedor: "Fornecedor Exemplo Zeta",
    departamento: "Comercial",
    valor: 860,
    etapa: "aberta",
    aberturaEmDias: -1,
    prazoEmDias: 1,
  },
  {
    codigo: "REQ-007",
    item: "Insumos de limpeza e copa (exemplo)",
    categoria: "Insumos",
    fornecedor: "Fornecedor Exemplo Beta",
    departamento: "Operações",
    valor: 2140.5,
    etapa: "aprovacao",
    aberturaEmDias: -6,
    prazoEmDias: 3,
  },
  {
    codigo: "REQ-008",
    item: "Monitores adicionais (exemplo)",
    categoria: "Equipamentos de TI",
    fornecedor: "Fornecedor Exemplo Alfa",
    departamento: "Operações",
    valor: 6350,
    etapa: "pedido",
    aberturaEmDias: -8,
    prazoEmDias: 9,
  },
  {
    codigo: "REQ-009",
    item: "Treinamento externo da equipe (exemplo)",
    categoria: "Serviços",
    fornecedor: "Fornecedor Exemplo Eta",
    departamento: "Financeiro",
    valor: 5200,
    etapa: "aberta",
    aberturaEmDias: -4,
    prazoEmDias: 14,
  },
  {
    codigo: "REQ-010",
    item: "Peças de reposição (exemplo)",
    categoria: "Manutenção",
    fornecedor: "Fornecedor Exemplo Gama",
    departamento: "Manutenção",
    valor: 3175.25,
    etapa: "entregue",
    aberturaEmDias: -20,
    prazoEmDias: -6,
  },
  {
    codigo: "REQ-011",
    item: "Impressora reserva (exemplo)",
    categoria: "Equipamentos de TI",
    fornecedor: "Fornecedor Exemplo Delta",
    departamento: "Administrativo",
    valor: 2890,
    etapa: "cancelada",
    aberturaEmDias: -18,
    prazoEmDias: -4,
  },
  {
    codigo: "REQ-012",
    item: "Embalagens para expedição (exemplo)",
    categoria: "Logística",
    fornecedor: "Fornecedor Exemplo Zeta",
    departamento: "Operações",
    valor: 1680,
    etapa: "aprovacao",
    aberturaEmDias: -11,
    prazoEmDias: -1,
  },
];

export function criarRequisicoesExemplo(referencia = new Date()) {
  const hoje = hojeISO(referencia);
  return EXEMPLOS.map(({ aberturaEmDias, prazoEmDias, ...exemplo }) => ({
    id: exemplo.codigo.toLowerCase(),
    ...exemplo,
    dataAbertura: somarDiasISO(hoje, aberturaEmDias),
    prazo: somarDiasISO(hoje, prazoEmDias),
  }));
}
