import { AlertTriangle } from "lucide-react";
import type { PortfolioDashboardDto } from "@leilao-erp/types";
import { formatPercentShort } from "@/components/finance/guaranteed-block";
import { formatCurrency } from "@/lib/format";

/** Carteira: avaliação dividida em parte Caixa (certa) e parte cliente (incerta, âmbar), com a conta até o garantido e o projetado. */
export function PortfolioGuaranteed({ carteira }: { carteira: PortfolioDashboardDto["carteira"] }) {
  const caixaPct = Number(carteira.percentualFinanciadoCaixa);
  const clientePct = Math.round((100 - caixaPct) * 100) / 100;
  const negativo = Number(carteira.resultadoGarantido) < 0;

  return (
    <div className="mb-4 flex flex-col gap-3">
      <div className="flex h-4 w-full overflow-hidden rounded-full bg-muted" role="img" aria-label="Avaliação da carteira dividida entre parte Caixa e parte do cliente">
        <div className="bg-brand-petrol" style={{ width: `${caixaPct}%` }} title={`Parte Caixa: ${formatCurrency(carteira.parteCaixa)}`} />
        <div className="bg-forecast" style={{ width: `${clientePct}%` }} title={`Parte cliente: ${formatCurrency(carteira.parteCliente)}`} />
      </div>
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-brand-petrol" />
          Parte Caixa ({formatPercentShort(caixaPct)}): <strong>{formatCurrency(carteira.parteCaixa)}</strong>
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-forecast" />
          Parte cliente ({formatPercentShort(clientePct)}): <strong className="text-forecast-text">{formatCurrency(carteira.parteCliente)}</strong>
        </span>
      </div>
      <div className="flex flex-col gap-1 rounded-md bg-muted px-3 py-2 text-sm">
        <p>
          Parte Caixa {formatCurrency(carteira.parteCaixa)} − Custo incorrido {formatCurrency(carteira.custoIncorrido)} − Custos até a venda{" "}
          {formatCurrency(carteira.custosAteVenda)} = <strong>Resultado garantido {formatCurrency(carteira.resultadoGarantido)}</strong>
        </p>
        <p>
          + Parte cliente <span className="text-forecast-text">{formatCurrency(carteira.parteCliente)}</span> ={" "}
          <strong>Resultado projetado {formatCurrency(carteira.resultadoProjetado)}</strong>
        </p>
      </div>
      {negativo && (
        <p className="flex items-center gap-2 text-sm font-medium text-negative" role="alert">
          <AlertTriangle className="size-4 shrink-0" />A carteira só dá lucro se os clientes pagarem a parte deles.
        </p>
      )}
    </div>
  );
}
