import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { eq } from 'drizzle-orm';
import { users, type WmsDb } from '@wms/db';
import { DB_INSTANCE } from '../../database/database.module';
import { IS_PUBLIC_KEY } from './public.decorator';
import { verifyToken, type TokenPayload } from './token';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(DB_INSTANCE) private readonly db: WmsDb,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context
      .switchToHttp()
      .getRequest<{ headers: Record<string, string | undefined>; user?: TokenPayload }>();

    const authorization = request.headers.authorization ?? '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    const payload = token ? verifyToken(token) : null;
    if (!payload) {
      throw new UnauthorizedException('登录状态已失效，请重新登录');
    }

    // 每次请求回查账号状态，使停用/角色变更立即生效，而不是等令牌自然过期
    const [account] = await this.db
      .select({ status: users.status, role: users.role })
      .from(users)
      .where(eq(users.id, payload.sub));

    if (!account || account.status !== 1) {
      throw new UnauthorizedException('账号不存在或已被停用');
    }

    request.user = { ...payload, role: account.role };
    return true;
  }
}
