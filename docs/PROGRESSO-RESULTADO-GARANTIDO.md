# Progresso — Resultado garantido (parte Caixa) + filtro de imóveis

> Se a sessão for reiniciada, leia este arquivo primeiro e retome do ponto em que parou.

| Fase | Entrega | Status |
|---|---|---|
| 1 | Parâmetro e cálculo no backend | **Publicada em 23/12/2026** |
| 2 | Aba Financeiro do imóvel | **Publicada em 23/12/2026** (aguardando conferência visual do usuário) |
| 3 | Dashboard (garantido + filtro de imóveis) | **Publicada em 23/12/2026** (conferida pelo usuário) |
| 4 | Relatórios | **Implementada e commitada — aguardando OK final** (NÃO publicada; sem migração) |

## Decisões
- Plano da Fase 1 aprovado: tabela `company_settings`; permissões `parametros_financeiros:ver` e `:editar` (convenção `modulo:acao` do projeto); migração concede as duas ao ADMINISTRADOR das empresas existentes; recálculo retroativo ao mudar o percentual.
- Garantido só para imóvel ADQUIRIDA com avaliação (carteira e aba Financeiro). Vendido, cancelado, em análise e sem avaliação ficam nulos.
- Parte Caixa arredondada em centavos por imóvel; a carteira soma as partes, então garantido + parte cliente = projetado exato.

- Fase 2 (respostas do usuário): barra em CSS simples; cascata "Projeção de venda" mantida como está; em análise não mostra garantido (G6); 6 cards em 3 colunas (lg) e 6 (2xl).

- Fase 3 (respostas do usuário): seletor lista só os adquiridos; 5 cards (lg 3 colunas, 2xl 5); barra e conta acima da cascata; "Gerar relatório" leva o filtro (`propertyIds`; cabeçalho listando os imóveis fica para a Fase 4). Com filtro só de adquiridos, funil/reprovados/cancelados refletem só a seleção (ficam em 0 fora dela).

- Fase 4 (respostas do usuário): nota no fim do relatório (não em todas as páginas); filtro do Resumo do portfólio informado no subtítulo + caixa com a lista; investidor ganha coluna nova "Garantido (imóvel)" sem trocar as existentes.

## Pendências
- Confirmar: mudar o percentual recalcula tudo, inclusive imóveis antigos (G7, provisório).
- Confirmar: "Gerar relatório" do dashboard leva o filtro de imóveis (Fase 3, provisório).

## Fase 1 — levantamento
- Cálculo atual: `apps/api/src/modules/dashboard/portfolio-metrics.ts` (`projectedResult`, `marginPercent`, `roiPercent`, `computePortfolio`) e `finance/property-statement.ts` (`buildStatement`, por imóvel). Os dois usam as mesmas funções.
- Margem = resultado ÷ avaliação. ROI = resultado ÷ (custo incorrido + custos até a venda). Confirma G5.
- Não existe tabela nem tela de parâmetros do sistema (só `settings/roles|security|users`).
- Permissões: constante `PERMISSIONS` em `packages/types/src/permissions.ts`, sincronizada no banco a cada boot (`PermissionsCatalogService`). `ADMINISTRADOR` recebe `Object.values(PERMISSIONS)` só na criação da empresa.
- Auditoria: existe `audit_logs` + `AuditService.log` (before/after, aceita transação).

## Fase 1 — o que foi feito
- **Migração** `20261223120000_add_company_settings_parametros_financeiros` (só CREATE TABLE + INSERT; nada existente é alterado): tabela `company_settings`, 2 permissões, vínculo ao papel ADMINISTRADOR.
- **API**: módulo `financial-params` (`GET/PUT /financial-params`), histórico em `audit_logs` (`FinancialParameter`); `splitAvaliacao` e `guaranteedResult` em `portfolio-metrics.ts`; campos novos em `computePortfolio` (carteira e linhas) e em `buildStatement` (cards).
- **Web**: `/settings/financial-parameters` + item no menu Administração.
- **Testes**: `resultado-garantido.spec.ts` e `financial-params.service.spec.ts` (184 testes do backend passando).

## Fase 2 — o que foi feito
- `components/finance/guaranteed-block.tsx`: bloco "Garantido x depende do cliente" (barra Caixa/cliente, conta, alerta de garantido negativo, aviso de imóvel sem avaliação com link para editar).
- `property-statement.tsx`: 6 cards para adquirido (Resultado garantido destacado; projetado com "com os X% do cliente", X = 100 − % vigente). Vendido, cancelado e em análise não mudaram.
- Corrigido erro de lint da tela da Fase 1 (rascunho em vez de setState em efeito).
- Só frontend; typecheck, lint e `check:theme` limpos. Não foi aberto no navegador.

## Publicação das Fases 1 e 2 (23/12/2026)
Backup `C:\dev\backups-firmus\firmus-prod-20261223-pre-garantido.dump` (pg_dump 18, 40 tabelas); `prisma migrate deploy` aplicou `20261223120000_add_company_settings_parametros_financeiros` (18 migrações; 84 lançamentos e 11 imóveis intactos; 4 vínculos de permissão ao ADMINISTRADOR); push `041476e`; API (Railway) SUCCESS com 35 permissões sincronizadas. O usuário optou por não testar localmente.

## Fase 3 — o que foi feito
- **API**: `GET /dashboard/portfolio?month=&imovelIds=a,b` (aceita vírgula, repetido ou `[]`; vazio = carteira toda). O filtro entra na busca de imóveis, lançamentos (contas de caixa dos imóveis), aportes, jurídico, reforma e recebíveis; `FinanceService.getSummary(companyId, propertyIds?)` soma só as contas escolhidas. DTO ganhou `filtro` (selecionados + lista de adquiridos para o seletor). Alerta novo `garantido-negativo`. `createReportSchema.propertyIds` e `buildPortfolioContent` filtram o Resumo do portfólio.
- **Web**: filtro múltiplo com busca e "Limpar filtro" (`property-filter.tsx`), estado em `?mes=&imoveis=`; cards com garantido em destaque; `portfolio-guaranteed.tsx` (barra + conta) acima da cascata; tabela com Parte Caixa, Parte cliente, Resultado garantido e Margem garantida; bloco Caixa com título "Caixa · N imóveis selecionados".
- **Testes**: 189 na API (`dashboard-filtro.spec.ts` novo). Typecheck, lint, `check:theme` e `next build` limpos. Não aberto no navegador.

## Fase 4 — o que foi feito
- **Motor**: `ReportContent.footnote` (PDF: última página, texto atenuado; Excel: fim da primeira aba). `builders/guaranteed.ts` concentra a nota ("Resultado garantido considera X% da avaliação financiado pela Caixa.", X vigente na geração) e o bloco Garantido x cliente (barra, conta, alerta de negativo, aviso de sem avaliação).
- **DRE do imóvel (PDF e Excel)**: 6 cards (garantido em destaque), bloco novo e nota; Excel Resumo ganha Parte Caixa, Parte cliente, Resultado garantido, Margem e ROI garantidos. Dossiê herda os cards e a nota. Vendido/cancelado/em análise: sem garantido e sem nota.
- **Resumo do portfólio**: cards como o dashboard, bloco Garantido x cliente, tabela de adquiridos com Parte Caixa/cliente, garantido e margem garantida (relatório agora em paisagem), alerta de garantido negativo (vem do dashboard) e, com filtro, subtítulo "Filtro: N imóveis" + caixa no topo com os nomes; Caixa rotulado "imóveis selecionados".
- **Relatório para investidor (já existia)**: coluna "Garantido (imóvel)"; o garantido NÃO é dividido entre investidores; "resultado atribuível" segue a regra P5 sobre o projetado. Nota com o percentual vigente.
- **Testes**: 195 na API. PDFs de amostra (DRE H 02 e portfólio filtrado) renderizados e conferidos visualmente.
