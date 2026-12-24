import type { PortfolioDashboardDto, PropertyStatementDto } from "@leilao-erp/types";
import type { ReportSection } from "../report-content.types";
import { formatPercentBR } from "../report-format";

/** 80 → "80%"; 72.5 → "72,5%" (sem zeros à direita). */
export function shortPercent(value: number): string {
  return `${value.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

/** Nota de rodapé dos relatórios com resultado garantido; o percentual é o vigente na hora de gerar. */
export function guaranteedFootnote(percentual: string | number): string {
  return `Resultado garantido considera ${shortPercent(Number(percentual))} da avaliação financiado pela Caixa.`;
}

interface GuaranteedInput {
  percentual: string;
  avaliacao: string;
  parteCaixa: string;
  parteCliente: string;
  custoIncorrido: string;
  custosAteVenda: string;
  resultadoGarantido: string;
  resultadoProjetado: string;
  margemGarantida: string | null;
  roiGarantido: string | null;
  /** Quem paga a parte incerta no texto do alerta. */
  alvo: "imóvel" | "carteira";
}

/** Barra Parte Caixa x Parte cliente, a conta até garantido e projetado e o alerta de garantido negativo. */
function guaranteedSections(input: GuaranteedInput): ReportSection[] {
  const caixaPct = Number(input.percentual);
  const clientePct = Math.round((100 - caixaPct) * 100) / 100;
  const garantido = Number(input.resultadoGarantido);
  const sections: ReportSection[] = [
    {
      kind: "distribution",
      heading: "Garantido x depende do cliente",
      items: [
        { label: `Parte Caixa (${shortPercent(caixaPct)})`, value: Number(input.parteCaixa), percent: caixaPct },
        { label: `Parte cliente (${shortPercent(clientePct)})`, value: Number(input.parteCliente), percent: clientePct, tone: "forecast" },
      ],
    },
    {
      kind: "kv",
      heading: "Resultado garantido e projetado",
      rows: [
        { label: "Parte Caixa", value: Number(input.parteCaixa), format: "currency" },
        { label: "(−) Custo incorrido", value: -Number(input.custoIncorrido), format: "currency" },
        { label: "(−) Custos até a venda", value: -Number(input.custosAteVenda), format: "currency", tone: "forecast" },
        { label: "= Resultado garantido", value: garantido, format: "currency", tone: garantido < 0 ? "negative" : undefined },
        { label: "(+) Parte cliente", value: Number(input.parteCliente), format: "currency", tone: "forecast" },
        { label: "= Resultado projetado", value: Number(input.resultadoProjetado), format: "currency" },
        { label: "Margem garantida (garantido ÷ avaliação)", value: input.margemGarantida === null ? null : Number(input.margemGarantida), format: "percent" },
        { label: "ROI garantido (garantido ÷ custo + previstos)", value: input.roiGarantido === null ? null : Number(input.roiGarantido), format: "percent" },
      ],
    },
  ];
  if (garantido < 0) {
    sections.push({
      kind: "callout",
      tone: "negative",
      title: input.alvo === "imóvel" ? "Este imóvel só dá lucro se o cliente pagar a parte dele." : "A carteira só dá lucro se os clientes pagarem a parte deles.",
    });
  }
  return sections;
}

/** DRE e dossiê: bloco do imóvel adquirido. Sem avaliação, convida a cadastrá-la; outros momentos não têm garantido. */
export function statementGuaranteedSections(statement: PropertyStatementDto): ReportSection[] {
  if (statement.mode !== "ADQUIRIDO") return [];
  const { cards } = statement;
  if (cards.resultadoGarantido === null || cards.avaliacao === null || cards.parteCaixa === null || cards.parteCliente === null || cards.resultadoProjetado === null) {
    return [{ kind: "callout", tone: "info", title: "Cadastre a avaliação Caixa para calcular o resultado garantido." }];
  }
  return guaranteedSections({
    percentual: cards.percentualFinanciadoCaixa,
    avaliacao: cards.avaliacao,
    parteCaixa: cards.parteCaixa,
    parteCliente: cards.parteCliente,
    custoIncorrido: cards.capitalInvestido,
    custosAteVenda: cards.custosAteVenda,
    resultadoGarantido: cards.resultadoGarantido,
    resultadoProjetado: cards.resultadoProjetado,
    margemGarantida: cards.margemGarantidaPercentual,
    roiGarantido: cards.roiGarantidoPercentual,
    alvo: "imóvel",
  });
}

/** Resumo do portfólio: mesmo bloco, para a carteira de adquiridos com avaliação. */
export function portfolioGuaranteedSections(carteira: PortfolioDashboardDto["carteira"]): ReportSection[] {
  return guaranteedSections({
    percentual: carteira.percentualFinanciadoCaixa,
    avaliacao: carteira.avaliacao,
    parteCaixa: carteira.parteCaixa,
    parteCliente: carteira.parteCliente,
    custoIncorrido: carteira.custoIncorrido,
    custosAteVenda: carteira.custosAteVenda,
    resultadoGarantido: carteira.resultadoGarantido,
    resultadoProjetado: carteira.resultadoProjetado,
    margemGarantida: carteira.margemGarantidaPercentual,
    roiGarantido: carteira.roiGarantidoPercentual,
    alvo: "carteira",
  });
}

export const pctOrDash = (value: string | null) => (value === null ? "—" : formatPercentBR(Number(value)));
