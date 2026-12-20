import { Body, Controller, Get, Inject, Param, ParseIntPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  createLocationSchema,
  createSkuSchema,
  createWarehouseSchema,
  createZoneSchema,
  updateSkuSchema,
  type CreateLocationDto,
  type CreateSkuDto,
  type CreateWarehouseDto,
  type CreateZoneDto,
  type UpdateSkuDto,
} from '@wms/shared';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { Roles } from '../auth/roles.decorator';
import { MasterService } from './master.service';

@ApiTags('Master - 基础资料')
@Controller('master')
export class MasterController {
  constructor(@Inject(MasterService) private readonly masterService: MasterService) {}

  @Get('warehouses')
  listWarehouses() {
    return this.masterService.listWarehouses();
  }

  @Roles('ADMIN')
  @Post('warehouses')
  createWarehouse(
    @Body(new ZodValidationPipe(createWarehouseSchema)) dto: CreateWarehouseDto,
  ) {
    return this.masterService.createWarehouse(dto);
  }

  @Get('zones')
  listZones(@Query('warehouseId') warehouseId?: string) {
    return this.masterService.listZones(warehouseId ? Number(warehouseId) : undefined);
  }

  @Roles('ADMIN')
  @Post('zones')
  createZone(@Body(new ZodValidationPipe(createZoneSchema)) dto: CreateZoneDto) {
    return this.masterService.createZone(dto);
  }

  @Get('locations')
  listLocations(@Query('warehouseId') warehouseId?: string) {
    return this.masterService.listLocations(warehouseId ? Number(warehouseId) : undefined);
  }

  @Roles('ADMIN')
  @Post('locations')
  createLocation(@Body(new ZodValidationPipe(createLocationSchema)) dto: CreateLocationDto) {
    return this.masterService.createLocation(dto);
  }

  @Get('skus')
  listSkus(@Query('keyword') keyword?: string) {
    return this.masterService.listSkus(keyword);
  }

  @Roles('ADMIN')
  @Post('skus')
  createSku(@Body(new ZodValidationPipe(createSkuSchema)) dto: CreateSkuDto) {
    return this.masterService.createSku(dto);
  }

  @Roles('ADMIN')
  @Patch('skus/:id')
  updateSku(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateSkuSchema)) dto: UpdateSkuDto,
  ) {
    return this.masterService.updateSku(id, dto);
  }
}
