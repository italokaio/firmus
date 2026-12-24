import { Prisma } from "@prisma/client";
import { FinancialParamsService } from "./financial-params.service";

type Setting = { companyId: string; percentualFinanciadoCaixa: Prisma.Decimal; updatedAt: Date };

function setup(initial?: string) {
  let setting: Setting | null = initial
    ? { companyId: "c1", percentualFinanciadoCaixa: new Prisma.Decimal(initial), updatedAt: new Date("2026-12-01T00:00:00Z") }
    : null;
  const logs: Array<{ before: unknown; after: unknown; entityType: string }> = [];
  const tx = {
    companySetting: {
      findUnique: jest.fn(async () => setting),
      upsert: jest.fn(async ({ create, update }: { create: Setting; update: Partial<Setting> }) => {
        setting = setting
          ? { ...setting, ...update, updatedAt: new Date() }
          : { ...create, updatedAt: new Date() };
        return setting;
      }),
    },
  };
  const prisma = {
    ...tx,
    $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
    auditLog: { findMany: jest.fn(async () => []) },
  };
  const audit = { log: jest.fn(async (p: { before: unknown; after: unknown; entityType: string }) => void logs.push(p)) };
  const service = new FinancialParamsService(prisma as never, audit as never);
  return { service, logs, tx, audit };
}

describe("FinancialParamsService", () => {
  it("sem linha em company_settings vale o padrão de 80%", async () => {
    const { service } = setup();
    expect((await service.getPercentualCaixa("c1")).toFixed(2)).toBe("80.00");
    expect((await service.get("c1")).padrao).toBe(true);
  });

  it("primeira alteração grava o valor e registra anterior (padrão 80) e novo", async () => {
    const { service, logs } = setup();
    await service.update("c1", { percentualFinanciadoCaixa: 70 });
    expect((await service.getPercentualCaixa("c1")).toFixed(2)).toBe("70.00");
    expect(logs).toEqual([
      { client: expect.anything(), entityType: "FinancialParameter", entityId: "percentualFinanciadoCaixa", action: "UPDATE", before: { valor: "80.00" }, after: { valor: "70.00" } },
    ]);
  });

  it("alteração seguinte registra o valor anterior real", async () => {
    const { service, logs } = setup("70");
    await service.update("c1", { percentualFinanciadoCaixa: 75.5 });
    expect(logs[0]).toMatchObject({ before: { valor: "70.00" }, after: { valor: "75.50" } });
  });

  it("repetir o mesmo valor não grava nem cria histórico", async () => {
    const { service, logs, tx } = setup("70");
    await service.update("c1", { percentualFinanciadoCaixa: 70 });
    expect(logs).toHaveLength(0);
    expect(tx.companySetting.upsert).not.toHaveBeenCalled();
  });
});
