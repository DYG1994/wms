import { Inject, Injectable, Module, Global, OnModuleDestroy } from '@nestjs/common';
import { createDb, type DbConnection, type WmsDb } from '@wms/db';

export const DB_CONNECTION = Symbol('DB_CONNECTION');
export const DB_INSTANCE = Symbol('DB_INSTANCE');

@Injectable()
class DbShutdownService implements OnModuleDestroy {
  constructor(@Inject(DB_CONNECTION) private readonly conn: DbConnection) {}
  async onModuleDestroy() {
    await this.conn.pool.end();
  }
}

@Global()
@Module({
  providers: [
    {
      provide: DB_CONNECTION,
      useFactory: () => createDb(process.env.DATABASE_URL),
    },
    {
      provide: DB_INSTANCE,
      inject: [DB_CONNECTION],
      useFactory: (conn: DbConnection): WmsDb => conn.db,
    },
    DbShutdownService,
  ],
  exports: [DB_INSTANCE, DB_CONNECTION],
})
export class DatabaseModule {}
