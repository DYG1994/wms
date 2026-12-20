import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { signToken, verifyToken } from '../apps/api/src/modules/auth/token';

const user = { id: 7, username: 'admin', role: 'ADMIN' };

function forge(payload: Record<string, unknown>, secret: string): string {
  const b64 = (input: string) => Buffer.from(input).toString('base64url');
  const header = b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64(JSON.stringify(payload));
  const signature = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${signature}`;
}

describe('JWT 签发与校验', () => {
  it('签名后可正确解析载荷', () => {
    const token = signToken(user);
    expect(token.split('.')).toHaveLength(3);

    const payload = verifyToken(token);
    expect(payload).not.toBeNull();
    expect(payload!.sub).toBe(7);
    expect(payload!.username).toBe('admin');
    expect(payload!.role).toBe('ADMIN');
    expect(payload!.exp - payload!.iat).toBe(12 * 60 * 60);
  });

  it('篡改载荷后签名失效', () => {
    const [header, , signature] = signToken(user).split('.');
    const tamperedBody = Buffer.from(
      JSON.stringify({ sub: 1, username: 'admin', role: 'ADMIN', iat: 1, exp: 9_999_999_999 }),
    ).toString('base64url');
    expect(verifyToken(`${header}.${tamperedBody}.${signature}`)).toBeNull();
  });

  it('使用其他密钥签发的令牌不通过', () => {
    const now = Math.floor(Date.now() / 1000);
    const token = forge(
      { sub: 1, username: 'admin', role: 'ADMIN', iat: now, exp: now + 3600 },
      'another-secret-at-least-16',
    );
    expect(verifyToken(token)).toBeNull();
  });

  it('过期令牌不通过', () => {
    const now = Math.floor(Date.now() / 1000);
    const token = forge(
      { sub: 1, username: 'admin', role: 'ADMIN', iat: now - 7200, exp: now - 3600 },
      'test-secret-at-least-16-chars',
    );
    expect(verifyToken(token)).toBeNull();
  });

  it('结构非法返回 null', () => {
    expect(verifyToken('')).toBeNull();
    expect(verifyToken('a.b')).toBeNull();
    expect(verifyToken('a.b.c')).toBeNull();
  });
});
