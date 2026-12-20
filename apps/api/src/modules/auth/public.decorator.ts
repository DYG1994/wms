import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** 标记无需登录即可访问的接口（如登录、健康检查） */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
