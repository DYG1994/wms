import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { resolvePagination, toPageResult } from '../apps/api/src/common/pagination';

describe('resolvePagination', () => {
  it('缺省时使用默认值', () => {
    expect(resolvePagination()).toEqual({ page: 1, pageSize: 20, offset: 0 });
  });

  it('按页计算 offset', () => {
    expect(resolvePagination('3', '50')).toEqual({ page: 3, pageSize: 50, offset: 100 });
  });

  it('支持自定义默认页大小', () => {
    expect(resolvePagination(undefined, undefined, 10)).toEqual({
      page: 1,
      pageSize: 10,
      offset: 0,
    });
  });

  it('拒绝非法页码', () => {
    expect(() => resolvePagination('0')).toThrow(BadRequestException);
    expect(() => resolvePagination('-1')).toThrow(BadRequestException);
    expect(() => resolvePagination('1.5')).toThrow(BadRequestException);
    expect(() => resolvePagination('abc')).toThrow(BadRequestException);
  });

  it('页大小限制 1-200', () => {
    expect(resolvePagination('1', '200').pageSize).toBe(200);
    expect(() => resolvePagination('1', '201')).toThrow(BadRequestException);
    expect(() => resolvePagination('1', '0')).toThrow(BadRequestException);
  });
});

describe('toPageResult', () => {
  it('包装分页结果', () => {
    expect(toPageResult(['a', 'b'], 7, { page: 2, pageSize: 2, offset: 2 })).toEqual({
      items: ['a', 'b'],
      total: 7,
      page: 2,
      pageSize: 2,
    });
  });
});
