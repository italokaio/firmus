import { portfolioQuerySchema } from "@leilao-erp/types";
import { Prisma } from "@prisma/client";
import { DashboardService } from "./dashboard.service";
import { buildAlerts } from "./portfolio-metrics";

const H02 = "11111111-1111-4111-8111-111111111111";
const F201 = "22222222-2222-4222-8222-222222222222";
const NOW = new Date("2026-12-23T12:00:00.000Z");

function fakeService() {
  const calls: Record<string, unknown> = {};
  const rec = (name: string, rows: unknown[] = []) =>
    jest.fn(async (args: unknown) => {
      calls[name] = args;
      return rows;
    });
  const prisma = {
    property: {
      findMany: jest.fn(async (args: { where: { id?: unknown; status?: string } }) => {
        if (args.where.status === "ADQUIRIDA" && !args.where.id) {
          calls.disponiveis = args;
          return [{ id: H02, origem: "Alvorada III - H 02" }, { id: F201, origem: "Alvorada IV - F 201" }];
        }
        calls.properties = args;
        return [
          { id: H02, origem: "Alvorada III - H 02", status: "ADQUIRIDA", prioridade: "MEDIA", valorAvaliacao: new Prisma.Decimal(158000), etapaPosAquisicao: null, canceladoEm: null, acquisition: null },
        ];
      }),
    },
    transaction: { findMany: rec("transactions") },
    propertyInvestor: { aggregate: jest.fn(async (args: unknown) => ((calls.aportes = args), { _sum: { valorAporte: null } })) },
    legalCase: { findMany: rec("legalCases") },
    legalCaseEvent: { findMany: rec("legalEvents") },
    renovationTask: { findMany: rec("tasks") },
    receivable: { findMany: rec("receivables") },
  };
  const finance = { getSummary: jest.fn(async (...args: unknown[]) => ((calls.summary = args), { saldoConsolidado: "0.00" })) };
  const params = { getPercentualCaixa: jest.fn(async () => new Prisma.Decimal(80)) };
  const service = new DashboardService(prisma as never, finance as never, params as never);
  return { service, calls, finance };
}

describe("filtro de imóveis no dashboard (3B)", () => {
  it("com filtro, todas as buscas ficam restritas aos imóveis escolhidos e o caixa soma só as contas deles", async () => {
    const { service, calls } = fakeService();
    const dto = await service.getPortfolio("c1", undefined, NOW, [H02]);

    expect(calls.properties).toMatchObject({ where: { companyId: "c1", id: { in: [H02] } } });
    expect(calls.transactions).toMatchObject({ where: { financeAccount: { companyId: "c1", propertyId: { in: [H02] } } } });
    expect(calls.summary).toEqual(["c1", [H02]]);
    expect(calls.aportes).toMatchObject({ where: { property: { companyId: "c1", id: { in: [H02] } } } });
    expect(calls.legalCases).toMatchObject({ where: { property: { id: { in: [H02] } } } });
    expect(calls.legalEvents).toMatchObject({ where: { legalCase: { property: { id: { in: [H02] } } } } });
    expect(calls.tasks).toMatchObject({ where: { property: { id: { in: [H02] } } } });
    expect(calls.receivables).toMatchObject({ where: { sale: { property: { id: { in: [H02] } } } } });
    expect(dto.filtro.imoveisSelecionados).toBe(1);
    // a lista de opções do seletor não é filtrada
    expect(dto.filtro.imoveisDisponiveis).toHaveLength(2);
    expect(dto.carteira.resultadoGarantido).toBe("126400.00"); // sem custos lançados: só a parte Caixa
  });

  it("sem filtro, nada é restrito (carteira toda) e o caixa é da empresa inteira", async () => {
    const { service, calls } = fakeService();
    const dto = await service.getPortfolio("c1", undefined, NOW);
    expect(calls.properties).toMatchObject({ where: { companyId: "c1" } });
    expect((calls.properties as { where: object }).where).not.toHaveProperty("id");
    expect(calls.summary).toEqual(["c1", undefined]);
    expect(dto.filtro.imoveisSelecionados).toBe(0);
  });
});

describe("parâmetro imovelIds da URL", () => {
  const parse = (query: Record<string, unknown>) => portfolioQuerySchema.safeParse(query);
  it("aceita lista separada por vírgula, repetida ou única, sem duplicar", () => {
    expect(parse({ imovelIds: `${H02},${F201}` }).data?.imovelIds).toEqual([H02, F201]);
    expect(parse({ imovelIds: [H02, F201, H02] }).data?.imovelIds).toEqual([H02, F201]);
    expect(parse({ imovelIds: H02 }).data?.imovelIds).toEqual([H02]);
  });
  it("vazio ou ausente = carteira toda; id inválido é recusado", () => {
    expect(parse({}).data?.imovelIds).toBeUndefined();
    expect(parse({ imovelIds: "" }).data?.imovelIds).toBeUndefined();
    expect(parse({ imovelIds: "abc" }).success).toBe(false);
  });
});

describe("alerta de garantido negativo", () => {
  const base = {
    now: NOW,
    adquiridos: [],
    legalCasesAguardandoPagamento: [],
    legalEventsPendentes: [],
    renovationTasks: [],
    receivablesPendentes: [],
    lancamentosSemOrigem: [],
    previstosVencidos: 0,
  };
  it("aparece com os imóveis envolvidos e some quando não há nenhum", () => {
    const alerts = buildAlerts({ ...base, garantidoNegativo: [{ id: H02 }] });
    expect(alerts.find((a) => a.id === "garantido-negativo")).toMatchObject({ tone: "negative", count: 1, propertyIds: [H02] });
    expect(buildAlerts({ ...base }).some((a) => a.id === "garantido-negativo")).toBe(false);
  });
});
