# Progresso — Resultado garantido (parte Caixa) + filtro de imóveis

> Se a sessão for reiniciada, leia este arquivo primeiro e retome do ponto em que parou.

| Fase | Entrega | Status |
|---|---|---|
| 1 | Parâmetro e cálculo no backend | **Publicada em 23/12/2026** |
| 2 | Aba Financeiro do imóvel | **Publicada em 23/12/2026** (aguardando conferência visual do usuário) |
| 3 | Dashboard (garantido + filtro de imóveis) | Não iniciada |
| 4 | Relatórios | Não iniciada |

## Decisões
- Plano da Fase 1 aprovado: tabela `company_settings`; permissões `parametros_financeiros:ver` e `:editar` (convenção `modulo:acao` do projeto); migração concede as duas ao ADMINISTRADOR das empresas existentes; recálculo retroativo ao mudar o percentual.
- Garantido só para imóvel ADQUIRIDA com avaliação (carteira e aba Financeiro). Vendido, cancelado, em análise e sem avaliação ficam nulos.
- Parte Caixa arredondada em centavos por imóvel; a carteira soma as partes, então garantido + parte cliente = projetado exato.

- Fase 2 (respostas do usuário): barra em CSS simples; cascata "Projeção de venda" mantida como está; em análise não mostra garantido (G6); 6 cards em 3 colunas (lg) e 6 (2xl).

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
