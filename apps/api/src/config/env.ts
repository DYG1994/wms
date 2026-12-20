export interface AppEnv {
  port: number;
  host: string;
  corsOrigins: string[];
  jwtSecret: string;
}

let cached: AppEnv | null = null;

/**
 * 启动时校验必需的环境变量，缺失或不合规直接抛错退出，
 * 避免用兜底密钥/兜底数据库地址悄悄跑起来。
 */
export function getEnv(): AppEnv {
  if (cached) return cached;

  const missing = ['DATABASE_URL', 'JWT_SECRET'].filter((key) => !process.env[key]?.trim());
  if (missing.length > 0) {
    throw new Error(`缺少必需环境变量：${missing.join(', ')}（参考 .env.example）`);
  }

  const jwtSecret = process.env.JWT_SECRET!.trim();
  if (jwtSecret.length < 16) {
    throw new Error('JWT_SECRET 至少 16 个字符，请使用随机字符串');
  }

  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) {
    throw new Error(`PORT 不是合法端口：${process.env.PORT}`);
  }

  cached = {
    port,
    host: process.env.HOST ?? '0.0.0.0',
    corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
    jwtSecret,
  };
  return cached;
}
