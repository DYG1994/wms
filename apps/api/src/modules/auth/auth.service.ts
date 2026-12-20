import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { hashPassword, users, verifyPassword, type WmsDb } from '@wms/db';
import type { ChangePasswordDto, LoginDto } from '@wms/shared';
import { DB_INSTANCE } from '../../database/database.module';
import { signToken } from './token';

export interface AuthProfile {
  id: number;
  username: string;
  displayName: string;
  role: string;
  lastLoginAt: string | null;
}

const MAX_FAILURES = 5;
const FAILURE_WINDOW_MS = 10 * 60 * 1000;
const LOCK_MS = 10 * 60 * 1000;

interface AttemptRecord {
  count: number;
  firstFailedAt: number;
  lockedUntil: number;
}

@Injectable()
export class AuthService {
  /** 单实例内存计数，防止口令爆破；多实例部署时应换 Redis */
  private readonly attempts = new Map<string, AttemptRecord>();

  constructor(@Inject(DB_INSTANCE) private readonly db: WmsDb) {}

  private assertNotLocked(username: string) {
    const record = this.attempts.get(username);
    if (!record) return;
    if (record.lockedUntil > Date.now()) {
      const minutes = Math.ceil((record.lockedUntil - Date.now()) / 60000);
      throw new HttpException(
        `登录失败次数过多，请 ${minutes} 分钟后再试`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (Date.now() - record.firstFailedAt > FAILURE_WINDOW_MS) {
      this.attempts.delete(username);
    }
  }

  private recordFailure(username: string) {
    const now = Date.now();
    const record = this.attempts.get(username);
    if (!record || now - record.firstFailedAt > FAILURE_WINDOW_MS) {
      this.attempts.set(username, { count: 1, firstFailedAt: now, lockedUntil: 0 });
      return;
    }
    record.count += 1;
    if (record.count >= MAX_FAILURES) {
      record.lockedUntil = now + LOCK_MS;
    }
  }

  async login(dto: LoginDto): Promise<{ token: string; user: AuthProfile }> {
    this.assertNotLocked(dto.username);

    const [user] = await this.db.select().from(users).where(eq(users.username, dto.username));

    if (!user || !verifyPassword(dto.password, user.passwordHash)) {
      this.recordFailure(dto.username);
      throw new UnauthorizedException('用户名或密码错误');
    }
    if (user.status !== 1) {
      throw new UnauthorizedException('账号已被停用，请联系管理员');
    }

    this.attempts.delete(dto.username);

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

  async changePassword(userId: number, dto: ChangePasswordDto): Promise<{ success: true }> {
    const [user] = await this.db.select().from(users).where(eq(users.id, userId));
    if (!user) {
      throw new UnauthorizedException('账号不存在');
    }
    if (!verifyPassword(dto.oldPassword, user.passwordHash)) {
      throw new BadRequestException('原密码不正确');
    }
    if (dto.oldPassword === dto.newPassword) {
      throw new BadRequestException('新密码不能与原密码相同');
    }

    await this.db
      .update(users)
      .set({ passwordHash: hashPassword(dto.newPassword), updatedAt: new Date() })
      .where(eq(users.id, userId));

    this.attempts.clear();
    return { success: true };
  }
}
