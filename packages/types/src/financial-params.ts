import { z } from "zod";

/** Padrão da empresa enquanto ninguém editar: a Caixa financia 80% da avaliação. */
export const DEFAULT_PERCENTUAL_FINANCIADO_CAIXA = "80.00";

/** Número de 0 a 100 com no máximo 2 casas decimais. */
export const updateFinancialParamsSchema = z.object({
  percentualFinanciadoCaixa: z
    .number({ invalid_type_error: "Informe um número" })
    .min(0, "O percentual deve ficar entre 0 e 100")
    .max(100, "O percentual deve ficar entre 0 e 100")
    .refine((value) => Number.isInteger(Math.round(value * 1e6) / 1e4), "Use no máximo 2 casas decimais"),
});
export type UpdateFinancialParamsInput = z.infer<typeof updateFinancialParamsSchema>;

export interface FinancialParamsChangeDto {
  id: string;
  /** Valor anterior (null na primeira alteração, quando valia o padrão). */
  valorAnterior: string | null;
  valorNovo: string;
  usuario: { id: string; name: string } | null;
  alteradoEm: string;
}

export interface FinancialParamsDto {
  percentualFinanciadoCaixa: string;
  /** true enquanto ninguém alterou e vale o padrão. */
  padrao: boolean;
  atualizadoEm: string | null;
  historico: FinancialParamsChangeDto[];
}
