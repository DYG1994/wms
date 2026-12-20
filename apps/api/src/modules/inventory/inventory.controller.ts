import { Body, Controller, Get, Inject, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { moveInventorySchema, type MoveInventoryDto } from '@wms/shared';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { resolvePagination } from '../../common/pagination';
import { InventoryService } from './inventory.service';

@ApiTags('Inventory - 库存与流水')
@Controller('inventory')
export class InventoryController {
  constructor(@Inject(InventoryService) private readonly inventoryService: InventoryService) {}

  @Get()
  listInventory(
    @Query('warehouseId') warehouseId?: string,
    @Query('keyword') keyword?: string,
    @Query('skuId') skuId?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.inventoryService.listInventory(
      {
        warehouseId: warehouseId ? Number(warehouseId) : undefined,
        keyword,
        skuId: skuId ? Number(skuId) : undefined,
      },
      resolvePagination(page, pageSize),
    );
  }

  @Get('txns')
  listTxns(
    @Query('bizNo') bizNo?: string,
    @Query('skuId') skuId?: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
  ) {
    return this.inventoryService.listTxns(
      {
        bizNo,
        skuId: skuId ? Number(skuId) : undefined,
      },
      resolvePagination(page, pageSize),
    );
  }

  @Post('move')
  moveInventory(@Body(new ZodValidationPipe(moveInventorySchema)) dto: MoveInventoryDto) {
    return this.inventoryService.moveInventory(dto);
  }
}
