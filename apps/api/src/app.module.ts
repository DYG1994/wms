import { Controller, Get, Inject, Module } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { WmsDb } from '@wms/db';
import { DB_INSTANCE, DatabaseModule } from './database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { Public } from './modules/auth/public.decorator';
import { MasterModule } from './modules/master/master.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { InboundModule } from './modules/inbound/inbound.module';
import { OutboundModule } from './modules/outbound/outbound.module';
import { StocktakeModule } from './modules/stocktake/stocktake.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { UsersModule } from './modules/users/users.module';

@Public()
@Controller('health')
class HealthController {
  constructor(@Inject(DB_INSTANCE) private readonly db: WmsDb) {}

  @Get()
  async check() {
    await this.db.execute(sql`SELECT 1`);
    return { status: 'ok', database: 'mysql8', timestamp: new Date().toISOString() };
  }
}

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    MasterModule,
    InventoryModule,
    InboundModule,
    OutboundModule,
    StocktakeModule,
    DashboardModule,
    UsersModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
