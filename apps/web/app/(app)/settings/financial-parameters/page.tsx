"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Landmark, Loader2 } from "lucide-react";
import { PERMISSIONS, updateFinancialParamsSchema, type FinancialParamsDto } from "@leilao-erp/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient, ApiError } from "@/lib/api/client";
import { usePermission } from "@/lib/hooks/use-permission";

const pct = (value: string) => `${Number(value).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const dateTime = (value: string) =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));

export default function FinancialParametersPage() {
  const canEdit = usePermission(PERMISSIONS.PARAMETROS_FINANCEIROS_EDITAR);
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["financial-params"],
    queryFn: () => apiClient.get<FinancialParamsDto>("/financial-params"),
  });

  // Rascunho só existe depois que o usuário digita; antes disso o campo mostra o valor vigente.
  const [draft, setDraft] = React.useState<string | null>(null);
  const value =
    draft ?? (data ? Number(data.percentualFinanciadoCaixa).toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 }) : "");
  const [error, setError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);

  const save = useMutation({
    mutationFn: (percentual: number) => apiClient.put<FinancialParamsDto>("/financial-params", { percentualFinanciadoCaixa: percentual }),
    onSuccess: () => {
      setSaved(true);
      setDraft(null);
      // Todos os números de garantido dependem do percentual.
      void queryClient.invalidateQueries();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : "Não foi possível salvar"),
  });

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaved(false);
    const parsed = updateFinancialParamsSchema.safeParse({ percentualFinanciadoCaixa: Number(value.replace(",", ".")) });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Valor inválido");
      return;
    }
    save.mutate(parsed.data.percentualFinanciadoCaixa);
  }

  const current = Number(data?.percentualFinanciadoCaixa ?? 80);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Parâmetros financeiros</h1>
        <p className="text-sm text-muted-foreground">Valores que alimentam o resultado garantido no dashboard, na aba Financeiro e nos relatórios.</p>
      </div>

      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Landmark className="size-4" />
            Percentual financiado pela Caixa
          </CardTitle>
          <CardDescription>
            Quando o imóvel é vendido, a Caixa financia este percentual da avaliação. Esse valor é certo (parte Caixa). O restante é pago pelo cliente e é incerto (parte cliente).
            Resultado garantido = parte Caixa − custo incorrido − custos até a venda.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="percentual">Percentual (0 a 100, até 2 casas)</Label>
                <div className="flex items-center gap-2">
                  <Input id="percentual" inputMode="decimal" className="w-32" value={value} disabled={!canEdit} onChange={(e) => setDraft(e.target.value)} />
                  <span className="text-sm text-muted-foreground">%</span>
                </div>
                {data?.padrao && <p className="text-xs text-muted-foreground">Valor padrão do sistema: ninguém alterou ainda.</p>}
              </div>
              <p className="rounded-md bg-muted px-3 py-2 text-sm">
                Exemplo: avaliação de R$ 100.000,00 → parte Caixa de R$ {(current * 1000).toLocaleString("pt-BR", { minimumFractionDigits: 2 })} e parte cliente de R${" "}
                {((100 - current) * 1000).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.
              </p>
              <p className="text-xs text-muted-foreground">Ao alterar, todos os imóveis são recalculados com o novo percentual, inclusive os antigos.</p>
              {error && <p className="text-sm text-destructive">{error}</p>}
              {saved && <p className="text-sm text-success">Percentual salvo.</p>}
              {canEdit ? (
                <Button type="submit" disabled={save.isPending} className="w-fit">
                  {save.isPending && <Loader2 className="size-4 animate-spin" />}
                  Salvar
                </Button>
              ) : (
                <p className="text-xs text-muted-foreground">Você pode ver o percentual, mas não tem permissão para editá-lo.</p>
              )}
            </form>
          )}
        </CardContent>
      </Card>

      <Card className="max-w-3xl">
        <CardHeader>
          <CardTitle>Histórico de alterações</CardTitle>
        </CardHeader>
        <CardContent>
          {!data?.historico.length ? (
            <p className="text-sm text-muted-foreground">Nenhuma alteração registrada.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Quando</th>
                  <th className="py-2 pr-4 font-medium">Quem</th>
                  <th className="py-2 pr-4 font-medium">Anterior</th>
                  <th className="py-2 font-medium">Novo</th>
                </tr>
              </thead>
              <tbody>
                {data.historico.map((h) => (
                  <tr key={h.id} className="border-b last:border-0">
                    <td className="py-2 pr-4">{dateTime(h.alteradoEm)}</td>
                    <td className="py-2 pr-4">{h.usuario?.name ?? "—"}</td>
                    <td className="py-2 pr-4">{h.valorAnterior ? pct(h.valorAnterior) : "—"}</td>
                    <td className="py-2 font-medium">{pct(h.valorNovo)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
