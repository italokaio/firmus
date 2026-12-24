import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import {
  DEFAULT_PERCENTUAL_FINANCIADO_CAIXA,
  type FinancialParamsDto,
  type UpdateFinancialParamsInput,
} from "@leilao-erp/types";
import { PrismaService } from "../../infrastructure/prisma/prisma.service";
import { AuditService } from "../audit/audit.service";

export const FINANCIAL_PARAM_ENTITY = "FinancialParameter";
const HISTORY_LIMIT = 50;

/** Parâmetros financeiros da empresa. Sem linha em company_settings, vale o padrão (80%). */
@Injectable()
export class FinancialParamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** % financiado pela Caixa vigente (usado por dashboard, aba Financeiro e relatórios). */
  async getPercentualCaixa(companyId: string): Promise<Prisma.Decimal> {
    const setting = await this.prisma.companySetting.findUnique({
      where: { companyId },
      select: { percentualFinanciadoCaixa: true },
    });
    return setting?.percentualFinanciadoCaixa ?? new Prisma.Decimal(DEFAULT_PERCENTUAL_FINANCIADO_CAIXA);
  }

  async get(companyId: string): Promise<FinancialParamsDto> {
    const [setting, logs] = await Promise.all([
      this.prisma.companySetting.findUnique({ where: { companyId } }),
      this.prisma.auditLog.findMany({
        where: { companyId, entityType: FINANCIAL_PARAM_ENTITY, entityId: "percentualFinanciadoCaixa" },
        orderBy: { createdAt: "desc" },
        take: HISTORY_LIMIT,
        include: { user: { select: { id: true, name: true } } },
      }),
    ]);
    return {
      percentualFinanciadoCaixa: (setting?.percentualFinanciadoCaixa ?? new Prisma.Decimal(DEFAULT_PERCENTUAL_FINANCIADO_CAIXA)).toFixed(2),
      padrao: !setting,
      atualizadoEm: setting ? setting.updatedAt.toISOString() : null,
      historico: logs.map((log) => ({
        id: log.id,
        valorAnterior: readValue(log.before),
        valorNovo: readValue(log.after) ?? "",
        usuario: log.user,
        alteradoEm: log.createdAt.toISOString(),
      })),
    };
  }

  /** Grava o novo percentual e registra quem mudou, quando, o valor anterior e o novo (G7), na mesma transação. */
  async update(companyId: string, input: UpdateFinancialParamsInput): Promise<FinancialParamsDto> {
    const novo = new Prisma.Decimal(input.percentualFinanciadoCaixa).toDecimalPlaces(2);
    await this.prisma.$transaction(async (tx) => {
      const atual = await tx.companySetting.findUnique({ where: { companyId } });
      const anterior = atual?.percentualFinanciadoCaixa ?? null;
      if (anterior && anterior.equals(novo)) return; // nada mudou: sem registro no histórico
      await tx.companySetting.upsert({
        where: { companyId },
        create: { companyId, percentualFinanciadoCaixa: novo },
        update: { percentualFinanciadoCaixa: novo },
      });
      await this.audit.log({
        client: tx,
        entityType: FINANCIAL_PARAM_ENTITY,
        entityId: "percentualFinanciadoCaixa",
        action: "UPDATE",
        // Antes de qualquer edição valia o padrão; registra como valor anterior.
        before: { valor: (anterior ?? new Prisma.Decimal(DEFAULT_PERCENTUAL_FINANCIADO_CAIXA)).toFixed(2) },
        after: { valor: novo.toFixed(2) },
      });
    });
    return this.get(companyId);
  }
}

function readValue(json: unknown): string | null {
  if (json && typeof json === "object" && "valor" in json) return String((json as { valor: unknown }).valor);
  return null;
}
