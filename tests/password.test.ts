import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../packages/db/src/password';

describe('密码哈希', () => {
  it('生成 scrypt$salt$hash 格式', () => {
    const stored = hashPassword('Admin123');
    const parts = stored.split('$');
    expect(parts).toHaveLength(3);
    expect(parts[0]).toBe('scrypt');
    expect(parts[1]).toHaveLength(32);
    expect(parts[2]).toHaveLength(128);
  });

  it('同一密码每次加盐结果不同', () => {
    expect(hashPassword('Admin123')).not.toBe(hashPassword('Admin123'));
  });

  it('正确密码校验通过', () => {
    const stored = hashPassword('Admin123');
    expect(verifyPassword('Admin123', stored)).toBe(true);
  });

  it('错误密码校验失败', () => {
    const stored = hashPassword('Admin123');
    expect(verifyPassword('admin123', stored)).toBe(false);
    expect(verifyPassword('', stored)).toBe(false);
  });

  it('篡改或格式非法的哈希返回 false', () => {
    const stored = hashPassword('Admin123');
    const [, salt, hash] = stored.split('$');
    const flipped = `${hash.slice(0, -1)}${hash.endsWith('a') ? 'b' : 'a'}`;
    expect(verifyPassword('Admin123', `scrypt$${salt}$${flipped}`)).toBe(false);
    expect(verifyPassword('Admin123', 'plain-text')).toBe(false);
    expect(verifyPassword('Admin123', 'md5$$abc')).toBe(false);
  });
});
