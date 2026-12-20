import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@wms/shared';

export const ROLES_KEY = 'roles';

/** 限定可访问该接口的角色，未标记的接口对所有已登录用户开放 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
