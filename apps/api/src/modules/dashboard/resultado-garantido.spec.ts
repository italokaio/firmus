import { Prisma } from "@prisma/client";
import { updateFinancialParamsSchema } from "@leilao-erp/types";
import { buildStatement, type StatementProperty } from "../finance/property-statement";
import {
  computePortfolio,
  guaranteedResult,
  splitAvaliacao,
  type MetricProperty,
  type MetricTransaction,
} from "./portfolio-metrics";

const NOW = new Date("2026-12-23T12:00:00.000Z");
const EXTRAS = { saldoConsolidado: "0.00", aportesRegistrados: "0.00" };
const D = (v: string | number) => new Prisma.Decimal(v);

function property(id: string, avaliacao: string | null, overrides: Partial<MetricProperty> = {}): MetricProperty {
  return {
    id,
    origem: id,
    status: "ADQUIRIDA",
    prioridade: "MEDIA",
    avaliacao,
    etapa: null,
    dataAquisicao: null,
    ...overrides,
  };
}
function despesa(propertyId: string, amount: string, overrides: Partial<MetricTransaction> = {}): MetricTransaction {
  return {
    propertyId,
    amount,
    status: "REALIZADO",
    date: new Date("2026-12-01T00:00:00.000Z"),
    categoryType: "DESPESA",
    origemTipo: null,
    investidorId: null,
    investidorName: null,
    ...overrides,
  };
}

/** Conferência do dono do produto (23/12/2026, 80%): H 02 e carteira de 3 adquiridos. */
const PROPS = [
  property("H02", "158000.00"),
  property("X1", "130000.00"),
  property("X2", "128000.00"),
];
// H 02: 72.608,69. Os outros dois somam 127.671,27 (total da carteira 200.279,96).
const TXS = [despesa("H02", "72608.69"), despesa("X1", "70000.00"), despesa("X2", "57671.27")];

describe("splitAvaliacao / guaranteedResult (G2–G4)", () => {
  it("parte Caixa = avaliação × %, parte cliente = o resto", () => {
    const s = splitAvaliacao(D(158000), 80);
    expect(s.parteCaixa.toFixed(2)).toBe("126400.00");
    expect(s.parteCliente.toFixed(2)).toBe("31600.00");
  });

  it("arredonda em centavos e a soma das partes sempre fecha com a avaliação", () => {
    const s = splitAvaliacao(D("100000.01"), "33.33");
    expect(s.parteCaixa.plus(s.parteCliente).toFixed(2)).toBe("100000.01");
    expect(s.parteCaixa.decimalPlaces()).toBeLessThanOrEqual(2);
  });

  it("garantido = parte Caixa − custo incorrido − custos até a venda", () => {
    expect(guaranteedResult(D(126400), D("72608.69"), D(0)).toFixed(2)).toBe("53791.31");
    expect(guaranteedResult(D(126400), D("72608.69"), D(1000)).toFixed(2)).toBe("52791.31");
  });
});

describe("computePortfolio — resultado garantido", () => {
  const dto = computePortfolio(PROPS, TXS, EXTRAS, { now: NOW, percentualCaixa: 80 });

  it("Alvorada III · H 02 bate com a tabela de conferência", () => {
    const row = dto.adquiridos.find((r) => r.id === "H02")!;
    expect(row).toMatchObject({
      parteCaixa: "126400.00",
      parteCliente: "31600.00",
      resultadoGarantido: "53791.31",
      resultadoProjetado: "85391.31",
    });
    expect(Number(row.margemGarantidaPercentual).toFixed(1)).toBe("34.0");
  });

  it("carteira de 3 adquiridos bate com a tabela de conferência", () => {
    expect(dto.carteira).toMatchObject({
      percentualFinanciadoCaixa: "80.00",
      avaliacao: "416000.00",
      custoIncorrido: "200279.96",
      parteCaixa: "332800.00",
      parteCliente: "83200.00",
      resultadoGarantido: "132520.04",
      resultadoProjetado: "215720.04",
    });
    expect(Number(dto.carteira.margemGarantidaPercentual).toFixed(1)).toBe("31.9");
    expect(Number(dto.carteira.roiGarantidoPercentual).toFixed(1)).toBe("66.2");
  });

  it("garantido + parte cliente = projetado (carteira e cada imóvel)", () => {
    const c = dto.carteira;
    expect(D(c.resultadoGarantido).plus(c.parteCliente).toFixed(2)).toBe(c.resultadoProjetado);
    for (const row of dto.adquiridos) {
      expect(D(row.resultadoGarantido!).plus(row.parteCliente!).toFixed(2)).toBe(row.resultadoProjetado);
    }
  });

  it("sem informar o percentual vale o padrão de 80%", () => {
    const padrao = computePortfolio(PROPS, TXS, EXTRAS, { now: NOW });
    expect(padrao.carteira.resultadoGarantido).toBe("132520.04");
  });

  it("com 70% tudo é recalculado, inclusive a identidade com o projetado", () => {
    const d70 = computePortfolio(PROPS, TXS, EXTRAS, { now: NOW, percentualCaixa: 70 });
    expect(d70.carteira.parteCaixa).toBe("291200.00");
    expect(d70.carteira.parteCliente).toBe("124800.00");
    expect(d70.carteira.resultadoGarantido).toBe("90920.04"); // 291.200 − 200.279,96
    expect(D(d70.carteira.resultadoGarantido).plus(d70.carteira.parteCliente).toFixed(2)).toBe(d70.carteira.resultadoProjetado);
  });

  it("custos previstos (até a venda) entram no garantido", () => {
    const d = computePortfolio(
      [property("A", "100000")],
      [despesa("A", "40000"), despesa("A", "5000", { status: "PREVISTO" })],
      EXTRAS,
      { now: NOW, percentualCaixa: 80 },
    );
    expect(d.carteira.resultadoGarantido).toBe("35000.00"); // 80.000 − 40.000 − 5.000
    expect(d.carteira.resultadoProjetado).toBe("55000.00");
  });

  it("imóvel sem avaliação fica fora e nunca vira zero", () => {
    const d = computePortfolio([...PROPS, property("SEM", null)], [...TXS, despesa("SEM", "9999")], EXTRAS, { now: NOW });
    const row = d.adquiridos.find((r) => r.id === "SEM")!;
    expect(row).toMatchObject({ semAvaliacao: true, parteCaixa: null, parteCliente: null, resultadoGarantido: null, margemGarantidaPercentual: null });
    expect(d.carteira.resultadoGarantido).toBe("132520.04"); // igual à carteira sem ele
    expect(d.carteira.imoveisSemAvaliacao).toBe(1);
  });

  it("imóvel vendido não entra no garantido da carteira (G8)", () => {
    const d = computePortfolio([...PROPS, property("V", "200000", { status: "VENDIDA" })], [...TXS, despesa("V", "50000")], EXTRAS, { now: NOW });
    expect(d.carteira.parteCaixa).toBe("332800.00");
    expect(d.adquiridos.find((r) => r.id === "V")).toBeUndefined();
  });
});

describe("buildStatement — resultado garantido por imóvel", () => {
  const ACQUIRED: StatementProperty = {
    status: "ADQUIRIDA",
    etapa: null,
    avaliacao: "158000",
    dataAquisicao: null,
    canceladoEm: null,
    motivoCancelamento: null,
  };
  const cat = { id: "c1", name: "Aquisição de imóvel", type: "DESPESA" as const };
  const lanc = {
    id: "t1",
    financeAccountId: "acc",
    categoryId: "c1",
    category: cat,
    amount: "72608.69",
    date: new Date("2026-12-01T00:00:00.000Z"),
    description: null,
    status: "REALIZADO" as const,
    conciliado: false,
    conciliadoEm: null,
    origemTipo: null,
    investidorId: null,
    investidor: null,
    hasHistory: false,
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    updatedAt: new Date("2026-12-01T00:00:00.000Z"),
  };
  const build = (property: StatementProperty, percentualCaixa?: number) =>
    buildStatement({
      propertyId: "H02",
      property,
      transactions: [lanc],
      reformaOrcado: "0",
      fluxoMensal: [],
      statusFilter: "TODOS",
      now: NOW,
      percentualCaixa,
    }).cards;

  it("H 02 a 80% bate com a tabela e a aba Financeiro coincide com a linha do dashboard", () => {
    const cards = build(ACQUIRED, 80);
    expect(cards).toMatchObject({
      percentualFinanciadoCaixa: "80.00",
      parteCaixa: "126400.00",
      parteCliente: "31600.00",
      resultadoGarantido: "53791.31",
      resultadoProjetado: "85391.31",
    });
    expect(Number(cards.margemGarantidaPercentual).toFixed(1)).toBe("34.0");
    expect(Number(cards.roiGarantidoPercentual).toFixed(1)).toBe("74.1");

    const row = computePortfolio([property("H02", "158000")], [despesa("H02", "72608.69")], EXTRAS, { now: NOW }).adquiridos[0]!;
    expect(row.resultadoGarantido).toBe(cards.resultadoGarantido);
    expect(row.margemGarantidaPercentual).toBe(cards.margemGarantidaPercentual);
  });

  it("garantido negativo quando a parte Caixa não cobre o custo", () => {
    const cards = build(ACQUIRED, 40); // 63.200 − 72.608,69
    expect(cards.resultadoGarantido).toBe("-9408.69");
  });

  it("sem avaliação, vendido ou cancelado: sem garantido", () => {
    for (const p of [
      { ...ACQUIRED, avaliacao: null },
      { ...ACQUIRED, status: "VENDIDA" as const },
      { ...ACQUIRED, status: "AQUISICAO_CANCELADA" as const },
    ]) {
      expect(build(p)).toMatchObject({ parteCaixa: null, parteCliente: null, resultadoGarantido: null });
    }
  });
});

describe("validação do percentual (G7)", () => {
  const ok = (n: number) => updateFinancialParamsSchema.safeParse({ percentualFinanciadoCaixa: n }).success;
  it("aceita de 0 a 100 com até 2 casas", () => {
    for (const n of [0, 70, 80, 100, 72.5, 33.33]) expect(ok(n)).toBe(true);
  });
  it("recusa fora da faixa e com mais de 2 casas", () => {
    for (const n of [-1, 100.01, 101, 80.123, Number.NaN]) expect(ok(n)).toBe(false);
  });
});
