-- Só adiciona: nenhuma tabela, coluna ou linha existente é alterada ou removida.

-- CreateTable
CREATE TABLE "company_settings" (
    "companyId" TEXT NOT NULL,
    "percentualFinanciadoCaixa" DECIMAL(5,2) NOT NULL DEFAULT 80,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "company_settings_pkey" PRIMARY KEY ("companyId")
);

-- AddForeignKey
ALTER TABLE "company_settings" ADD CONSTRAINT "company_settings_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Novas permissões no catálogo (o app também as sincroniza a cada boot).
INSERT INTO "permissions" ("id", "key", "module")
VALUES
  (gen_random_uuid()::text, 'parametros_financeiros:ver', 'parametros_financeiros'),
  (gen_random_uuid()::text, 'parametros_financeiros:editar', 'parametros_financeiros')
ON CONFLICT ("key") DO NOTHING;

-- O papel Administrador das empresas já existentes ganha as duas permissões.
INSERT INTO "role_permissions" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."name" = 'ADMINISTRADOR'
  AND p."key" IN ('parametros_financeiros:ver', 'parametros_financeiros:editar')
ON CONFLICT DO NOTHING;
