import { createHmac, timingSafeEqual } from 'node:crypto';
import { getEnv } from '../../config/env';

export interface TokenPayload {
  sub: number;
  username: string;
  role: string;
  iat: number;
  exp: number;
}

const TOKEN_TTL_SECONDS = 12 * 60 * 60;

const b64url = (input: string) => Buffer.from(input).toString('base64url');

const secret = () => getEnv().jwtSecret;

export function signToken(user: { id: number; username: string; role: string }): string {
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = b64url(
    JSON.stringify({
      sub: user.id,
      username: user.username,
      role: user.role,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    }),
  );
  const data = `${header}.${body}`;
  const signature = createHmac('sha256', secret()).update(data).digest('base64url');
  return `${data}.${signature}`;
}

export function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, body, signature] = parts;
  const expected = createHmac('sha256', secret()).update(`${header}.${body}`).digest('base64url');
  const actualBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expected);
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as TokenPayload;
    if (typeof payload.exp !== 'number' || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
