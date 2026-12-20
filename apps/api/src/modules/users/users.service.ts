import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { desc, eq } from 'drizzle-orm';
import { hashPassword, users, type WmsDb } from '@wms/db';
import type { CreateUserDto, UpdateUserDto, UserRole } from '@wms/shared';
import { DB_INSTANCE } from '../../database/database.module';

export interface UserListItem {
  id: number;
  username: string;
  displayName: string;
  role: string;
  status: number;
  lastLoginAt: string | null;
  createdAt: string;
}

const toListItem = (row: {
  id: number;
  username: string;
  displayName: string;
  role: string;
  status: number;
  lastLoginAt: Date | null;
  createdAt: Date;
}): UserListItem => ({
  id: row.id,
  username: row.username,
  displayName: row.displayName,
  role: row.role,
  status: row.status,
  lastLoginAt: row.lastLoginAt ? row.lastLoginAt.toISOString() : null,
  createdAt: row.createdAt.toISOString(),
});

@Injectable()
export class UsersService {
  constructor(@Inject(DB_INSTANCE) private readonly db: WmsDb) {}

  async list(): Promise<UserListItem[]> {
    const rows = await this.db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        role: users.role,
        status: users.status,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.id));
    return rows.map(toListItem);
  }

  async create(dto: CreateUserDto): Promise<UserListItem> {
    const [existing] = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.username, dto.username));
    if (existing) {
      throw new ConflictException(`用户名 ${dto.username} 已存在`);
    }

    const now = new Date();
    await this.db.insert(users).values({
      username: dto.username,
      passwordHash: hashPassword(dto.password),
      displayName: dto.displayName || dto.username,
      role: dto.role,
      status: 1,
      createdAt: now,
      updatedAt: now,
    });

    const [created] = await this.db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        role: users.role,
        status: users.status,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.username, dto.username));
    return toListItem(created);
  }

  async update(id: number, dto: UpdateUserDto, operatorId: number): Promise<UserListItem> {
    const [target] = await this.db.select().from(users).where(eq(users.id, id));
    if (!target) {
      throw new NotFoundException('账号不存在');
    }
    if (id === operatorId && (dto.status === 0 || (dto.role && dto.role !== 'ADMIN'))) {
      throw new BadRequestException('不能停用或降级当前登录的管理员账号');
    }

    const patch: {
      displayName?: string;
      role?: UserRole;
      status?: number;
      passwordHash?: string;
      updatedAt: Date;
    } = { updatedAt: new Date() };
    if (dto.displayName !== undefined) patch.displayName = dto.displayName;
    if (dto.role !== undefined) patch.role = dto.role;
    if (dto.status !== undefined) patch.status = dto.status;
    if (dto.password !== undefined) patch.passwordHash = hashPassword(dto.password);

    if (Object.keys(patch).length === 1) {
      throw new BadRequestException('没有需要更新的字段');
    }

    await this.db.update(users).set(patch).where(eq(users.id, id));

    const [updated] = await this.db
      .select({
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        role: users.role,
        status: users.status,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, id));
    return toListItem(updated);
  }
}
