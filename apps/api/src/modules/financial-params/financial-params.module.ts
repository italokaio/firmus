import { Module } from "@nestjs/common";
import { FinancialParamsController } from "./financial-params.controller";
import { FinancialParamsService } from "./financial-params.service";

@Module({
  controllers: [FinancialParamsController],
  providers: [FinancialParamsService],
  exports: [FinancialParamsService],
})
export class FinancialParamsModule {}
