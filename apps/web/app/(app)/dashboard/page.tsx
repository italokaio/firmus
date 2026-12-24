"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { FileText, Home, Loader2, Percent, Scale, ShieldCheck, Wallet } from "lucide-react";
import { PERMISSIONS, type PortfolioDashboardDto, type ReportDto } from "@leilao-erp/types";
import { AcquiredTable } from "@/components/dashboard/acquired-table";
import { PortfolioGuaranteed } from "@/components/dashboard/portfolio-guaranteed";
import { PropertyFilter } from "@/components/dashboard/property-filter";
import { formatPercentShort } from "@/components/finance/guaranteed-block";
import { AlertsCard, CapitalOriginCard, CashCard, FunnelCard } from "@/components/dashboard/portfolio-sections";
import { ProjectionWaterfall } from "@/components/dashboard/projection-waterfall";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { KpiCard } from "@/components/ui/kpi-card";
import { ApiError, apiClient } from "@/lib/api/client";
import { formatCurrency, formatPercent } from "@/lib/format";
import { usePermission } from "@/lib/hooks/use-permission";
import { useAuthStore } from "@/lib/stores/auth-store";

const currentMonth = () => new Date().toISOString().slice(0, 7);

function monthLabel(month: string): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// useSearchParams exige Suspense no build; o estado (mês e imóveis) mora na URL para poder recarregar e compartilhar.
export default function DashboardPage() {
  return (
    <React.Suspense fallback={null}>
      <DashboardContent />
    </React.Suspense>
  );
}

function DashboardContent() {
  const user = useAuthStore((state) => state.user);
  const canGenerateReport = usePermission(PERMISSIONS.REPORTS_MANAGE);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const month = searchParams.get("mes") ?? currentMonth();
  const imovelIds = React.useMemo(
    () => (searchParams.get("imoveis") ?? "").split(",").filter(Boolean),
    [searchParams],
  );

  /** Atualiza a URL sem empilhar histórico; valores vazios saem da query string. */
  function updateUrl(next: { mes?: string; imoveis?: string[] }) {
    const params = new URLSearchParams(searchParams.toString());
    if (next.mes !== undefined) {
      if (next.mes && next.mes !== currentMonth()) params.set("mes", next.mes);
      else params.delete("mes");
    }
    if (next.imoveis !== undefined) {
      if (next.imoveis.length) params.set("imoveis", next.imoveis.join(","));
      else params.delete("imoveis");
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  const { data, isLoading, isError } = useQuery({
    queryKey: ["dashboard-portfolio", month, imovelIds],
    queryFn: () =>
      apiClient.get<PortfolioDashboardDto>(
        `/dashboard/portfolio?month=${month}${imovelIds.length ? `&imovelIds=${imovelIds.join(",")}` : ""}`,
      ),
    enabled: /^\d{4}-\d{2}$/.test(month),
    placeholderData: (previous) => previous,
  });

  const generateReport = useMutation({
    mutationFn: () =>
      apiClient.post<ReportDto>("/reports", {
        type: "PORTFOLIO_SUMMARY",
        format: "PDF",
        ...(imovelIds.length ? { propertyIds: imovelIds } : {}),
      }),
    onSuccess: (report) => window.open(report.downloadUrl, "_blank", "noopener"),
  });

  const carteira = data?.carteira;
  const loading = isLoading || !data || !carteira;
  const dash = "…";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Olá, {user?.name?.split(" ")[0]}</h1>
          <p className="text-sm capitalize text-muted-foreground">{monthLabel(month)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PropertyFilter
            options={data?.filtro.imoveisDisponiveis ?? []}
            selected={imovelIds}
            onChange={(ids) => updateUrl({ imoveis: ids })}
          />
          <Input
            type="month"
            aria-label="Mês de referência"
            className="w-44"
            value={month}
            onChange={(e) => updateUrl({ mes: e.target.value })}
          />
          {canGenerateReport && (
            <Button variant="outline" disabled={generateReport.isPending} onClick={() => generateReport.mutate()}>
              {generateReport.isPending ? <Loader2 className="animate-spin" /> : <FileText />}
              Gerar relatório
            </Button>
          )}
        </div>
      </div>

      {generateReport.isError && (
        <p className="text-sm text-negative">
          {generateReport.error instanceof ApiError ? generateReport.error.message : "Não foi possível gerar o relatório."}
        </p>
      )}
      {isError && <p className="text-sm text-negative">Não foi possível carregar o dashboard.</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        <KpiCard
          label="Imóveis adquiridos"
          value={loading ? dash : String(data.counts.adquiridos)}
          subtitle={loading ? undefined : `de ${data.counts.cadastrados} cadastrados · ${data.counts.emAnalise} em análise`}
          icon={Home}
        />
        <KpiCard
          label="Capital investido"
          value={loading ? dash : formatCurrency(carteira.capitalInvestido)}
          subtitle="Despesas realizadas nos adquiridos"
          icon={Wallet}
        />
        <KpiCard
          label="Avaliação Caixa da carteira"
          value={loading ? dash : formatCurrency(carteira.avaliacao)}
          subtitle={
            loading
              ? undefined
              : carteira.imoveisSemAvaliacao > 0
                ? `${carteira.imoveisNaProjecao} imóvel(is) · ${carteira.imoveisSemAvaliacao} sem avaliação`
                : `${carteira.imoveisNaProjecao} imóvel(is)`
          }
          icon={Scale}
        />
        <KpiCard
          highlight
          label="Resultado garantido"
          value={loading ? dash : formatCurrency(carteira.resultadoGarantido)}
          subtitle={
            loading
              ? undefined
              : `Margem ${carteira.margemGarantidaPercentual ? formatPercent(carteira.margemGarantidaPercentual) : "—"} · ROI ${carteira.roiGarantidoPercentual ? formatPercent(carteira.roiGarantidoPercentual) : "—"}`
          }
          icon={ShieldCheck}
        />
        <KpiCard
          label="Resultado projetado"
          value={loading ? dash : formatCurrency(carteira.resultadoProjetado)}
          subtitle={
            loading
              ? undefined
              : `com os ${formatPercentShort(Math.round((100 - Number(carteira.percentualFinanciadoCaixa)) * 100) / 100)} do cliente · Margem ${carteira.margemPercentual ? formatPercent(carteira.margemPercentual) : "—"} · ROI ${carteira.roiPercentual ? formatPercent(carteira.roiPercentual) : "—"}`
          }
          icon={Percent}
        />
      </div>

      {data && <FunnelCard data={data} />}

      {data && carteira && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Projeção de resultado</CardTitle>
              <CardDescription>
                Parte Caixa − custo incorrido − custos até a venda = resultado garantido; somando a parte do cliente, o resultado
                projetado. Considera só adquiridos com avaliação
                {carteira.imoveisSemAvaliacao > 0 ? ` (${carteira.imoveisSemAvaliacao} fora por não ter avaliação)` : ""}.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <PortfolioGuaranteed carteira={carteira} />
              <ProjectionWaterfall carteira={carteira} />
              {Number(carteira.custosAteVenda) === 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Nenhum custo previsto lançado: lance os custos até a venda (documentação, jurídico, reforma,
                  condomínio…) como lançamentos “Previsto” para refinar o resultado.
                </p>
              )}
            </CardContent>
          </Card>
          <CashCard data={data} monthLabel={monthLabel(month)} />
        </div>
      )}

      {data && <CapitalOriginCard origins={data.origemCapital} />}
      {data && <AcquiredTable rows={data.adquiridos} />}
      {data && <AlertsCard alerts={data.alertas} />}
    </div>
  );
}
