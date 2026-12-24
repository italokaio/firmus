import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import type { StatementCardsDto } from "@leilao-erp/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/format";

/** 80.00 → "80"; 72.5 → "72,5" (sem zeros à direita). */
export function formatPercentShort(value: number): string {
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

/** Percentual da avaliação que o cliente paga (100 − % financiado pela Caixa). */
export function clientSharePercent(cards: Pick<StatementCardsDto, "percentualFinanciadoCaixa">): number {
  return Math.round((100 - Number(cards.percentualFinanciadoCaixa)) * 100) / 100;
}

/**
 * "Garantido x depende do cliente": divide a avaliação Caixa em parte Caixa (certa) e parte do
 * cliente (incerta, em âmbar) e mostra a conta que leva ao resultado garantido e ao projetado.
 * Todos os valores vêm prontos do backend; aqui só se exibem.
 */
export function GuaranteedBlock({ cards, propertyId }: { cards: StatementCardsDto; propertyId: string }) {
  if (!cards.avaliacao || !cards.parteCaixa || !cards.parteCliente || !cards.resultadoGarantido) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Garantido x depende do cliente</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Cadastre a avaliação Caixa para calcular o resultado garantido.{" "}
          <Link href={`/properties/${propertyId}/edit`} className="font-medium text-accent-text underline underline-offset-2">
            Editar imóvel
          </Link>
        </CardContent>
      </Card>
    );
  }

  const caixaPct = Number(cards.percentualFinanciadoCaixa);
  const clientePct = clientSharePercent(cards);
  const garantidoNegativo = Number(cards.resultadoGarantido) < 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Garantido x depende do cliente</CardTitle>
        <CardDescription>
          A Caixa financia {formatPercentShort(caixaPct)} da avaliação (valor certo). Os outros {formatPercentShort(clientePct)} são pagos
          pelo cliente e podem variar.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex h-4 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label="Avaliação Caixa dividida entre parte Caixa e parte do cliente">
          <div className="bg-brand-petrol" style={{ width: `${caixaPct}%` }} title={`Parte Caixa: ${formatCurrency(cards.parteCaixa)}`} />
          <div className="bg-forecast" style={{ width: `${clientePct}%` }} title={`Parte cliente: ${formatCurrency(cards.parteCliente)}`} />
        </div>
        <div className="flex flex-wrap justify-between gap-3 text-sm">
          <span className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-brand-petrol" />
            Parte Caixa ({formatPercentShort(caixaPct)}): <strong>{formatCurrency(cards.parteCaixa)}</strong>
          </span>
          <span className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-forecast" />
            Parte cliente ({formatPercentShort(clientePct)}):{" "}
            <strong className="text-forecast-text">{formatCurrency(cards.parteCliente)}</strong>
          </span>
        </div>

        <div className="flex flex-col gap-1 rounded-md bg-muted px-3 py-2 text-sm">
          <p>
            Parte Caixa {formatCurrency(cards.parteCaixa)} − Custo incorrido {formatCurrency(cards.capitalInvestido)} − Custos até a venda{" "}
            {formatCurrency(cards.custosAteVenda)} = <strong>Resultado garantido {formatCurrency(cards.resultadoGarantido)}</strong>
          </p>
          <p>
            + Parte cliente <span className="text-forecast-text">{formatCurrency(cards.parteCliente)}</span> ={" "}
            <strong>Resultado projetado {cards.resultadoProjetado ? formatCurrency(cards.resultadoProjetado) : "—"}</strong>
          </p>
        </div>

        {garantidoNegativo && (
          <p className="flex items-center gap-2 text-sm font-medium text-negative" role="alert">
            <AlertTriangle className="size-4 shrink-0" />
            Este imóvel só dá lucro se o cliente pagar a parte dele.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
