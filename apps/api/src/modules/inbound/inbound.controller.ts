import { Body, Controller, Get, Inject, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  confirmInboundSchema,
  createInboundOrderSchema,
  type ConfirmInboundDto,
  type CreateInboundOrderDto,
} from '@wms/shared';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { resolvePagination } from '../../common/pagination';
import { Roles } from '../auth/roles.decorator';
import { InboundService } from './inbound.service';

@ApiTags('Inbound - 入库管理')
@Controller('inbound')
export class InboundController {
  constructor(@Inject(InboundService) private readonly inboundService: InboundService) {}

  @Get()
  listOrders(@Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    return this.inboundService.listOrders(resolvePagination(page, pageSize));
  }

  @Get(':id')
  getOrder(@Param('id', ParseIntPipe) id: number) {
    return this.inboundService.getOrder(id);
  }

  @Roles('ADMIN', 'MANAGER')
  @Post()
  createOrder(@Body(new ZodValidationPipe(createInboundOrderSchema)) dto: CreateInboundOrderDto) {
    return this.inboundService.createOrder(dto);
  }

  @Post(':id/confirm')
  confirmOrder(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(confirmInboundSchema)) dto: ConfirmInboundDto,
  ) {
    return this.inboundService.confirmOrder(id, dto);
  }

  @Post(':id/cancel')
  cancelOrder(@Param('id', ParseIntPipe) id: number) {
    return this.inboundService.cancelOrder(id);
  }
}
