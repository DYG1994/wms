import { Body, Controller, Get, Inject, Param, ParseIntPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { createStocktakeOrderSchema, type CreateStocktakeOrderDto } from '@wms/shared';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { Roles } from '../auth/roles.decorator';
import { StocktakeService } from './stocktake.service';

@ApiTags('Stocktake - 盘点管理')
@Controller('stocktake')
export class StocktakeController {
  constructor(@Inject(StocktakeService) private readonly stocktakeService: StocktakeService) {}

  @Get()
  listOrders() {
    return this.stocktakeService.listOrders();
  }

  @Roles('ADMIN', 'MANAGER')
  @Post()
  createOrder(@Body(new ZodValidationPipe(createStocktakeOrderSchema)) dto: CreateStocktakeOrderDto) {
    return this.stocktakeService.createOrder(dto);
  }

  @Roles('ADMIN', 'MANAGER')
  @Post(':id/complete')
  completeOrder(@Param('id', ParseIntPipe) id: number) {
    return this.stocktakeService.completeOrder(id);
  }
}
