import { Body, Controller, Get, Put } from "@nestjs/common";
import {
  PERMISSIONS,
  updateFinancialParamsSchema,
  type AuthenticatedUser,
  type UpdateFinancialParamsInput,
} from "@leilao-erp/types";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { RequirePermission } from "../../common/decorators/require-permission.decorator";
import { ZodValidationPipe } from "../../common/pipes/zod-validation.pipe";
import { FinancialParamsService } from "./financial-params.service";

@Controller("financial-params")
export class FinancialParamsController {
  constructor(private readonly service: FinancialParamsService) {}

  @Get()
  @RequirePermission(PERMISSIONS.PARAMETROS_FINANCEIROS_VER)
  get(@CurrentUser() user: AuthenticatedUser) {
    return this.service.get(user.companyId);
  }

  @Put()
  @RequirePermission(PERMISSIONS.PARAMETROS_FINANCEIROS_EDITAR)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(updateFinancialParamsSchema)) body: UpdateFinancialParamsInput,
  ) {
    return this.service.update(user.companyId, body);
  }
}
