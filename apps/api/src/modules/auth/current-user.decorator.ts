import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { TokenPayload } from './token';

/** 从已通过鉴权的请求中取出当前登录用户 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): TokenPayload => {
    const request = ctx.switchToHttp().getRequest<{ user: TokenPayload }>();
    return request.user;
  },
);
