import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { users, verifyPassword, type WmsDb } from '@wms/db';
import type { LoginDto } from '@wms/shared';
import { DB_INSTANCE } from '../../database/database.module';
import { signToken } from './token';

export interface AuthProfile {
  id: number;
  username: string;
  displayName: string;
  role: string;
  lastLoginAt: string | null;
}

@Injectable()
export class AuthService {
  constructor(@Inject(DB_INSTANCE) private readonly db: WmsDb) {}

  async login(dto: LoginDto): Promise<{ token: string; user: AuthProfile }> {
    const [user] = await this.db.select().from(users).where(eq(users.username, dto.username));

    if (!user || !verifyPassword(dto.password, user.passwordHash)) {
      throw new UnauthorizedException('用户名或密码错误');
    }
    if (user.status !== 1) {
      throw new UnauthorizedException('账号已被停用，请联系管理员');
    }

    const now = new Date();
    await this.db.update(users).set({ lastLoginAt: now, updatedAt: now }).where(eq(users.id, user.id));

    return {
      token: signToken(user),
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        lastLoginAt: now.toISOString(),
      },
    };
  }

  async getProfile(userId: number): Promise<AuthProfile> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId));
    if (!user || user.status !== 1) {
      throw new UnauthorizedException('账号不存在或已被停用');
    }
    return {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
      lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    };
  }
}
