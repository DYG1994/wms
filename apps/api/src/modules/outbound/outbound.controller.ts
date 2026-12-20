import { Body, Controller, Get, Inject, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { createOutboundOrderSchema, type CreateOutboundOrderDto } from '@wms/shared';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { resolvePagination } from '../../common/pagination';
import { Roles } from '../auth/roles.decorator';
import { OutboundService } from './outbound.service';

@ApiTags('Outbound - 出库管理')
@Controller('outbound')
export class OutboundController {
  constructor(@Inject(OutboundService) private readonly outboundService: OutboundService) {}

  @Get()
  listOrders(@Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    return this.outboundService.listOrders(resolvePagination(page, pageSize));
  }

  @Roles('ADMIN', 'MANAGER')
  @Post()
  createOrder(@Body(new ZodValidationPipe(createOutboundOrderSchema)) dto: CreateOutboundOrderDto) {
    return this.outboundService.createOrder(dto);
  }

  @Post(':id/allocate')
  allocateOrder(@Param('id', ParseIntPipe) id: number) {
    return this.outboundService.allocateOrder(id);
  }

  @Post(':id/complete')
  completeOrder(@Param('id', ParseIntPipe) id: number) {
    return this.outboundService.completeOrder(id);
  }

  @Post(':id/cancel')
  cancelOrder(@Param('id', ParseIntPipe) id: number) {
    return this.outboundService.cancelOrder(id);
  }
}
