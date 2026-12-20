import { describe, expect, it } from 'vitest';
import {
  addQty,
  cmpQty,
  formatDisplayQty,
  formatQty,
  generateOrderNo,
  subQty,
  toDecimal,
} from '../packages/shared/src/decimal';

describe('decimal 数量计算', () => {
  it('formatQty 固定 4 位小数', () => {
    expect(formatQty('1')).toBe('1.0000');
    expect(formatQty(0.1)).toBe('0.1000');
    expect(formatQty('12.34567')).toBe('12.3457');
  });

  it('formatDisplayQty 去掉末尾零', () => {
    expect(formatDisplayQty('1.0000')).toBe('1');
    expect(formatDisplayQty('1.5000')).toBe('1.5');
    expect(formatDisplayQty('0.0000')).toBe('0');
    expect(formatDisplayQty('10')).toBe('10');
  });

  it('加减法避免浮点误差', () => {
    expect(addQty(0.1, 0.2)).toBe('0.3000');
    expect(subQty('0.3', '0.1')).toBe('0.2000');
    expect(addQty('999999999.9999', '0.0001')).toBe('1000000000.0000');
  });

  it('cmpQty 返回 -1 / 0 / 1', () => {
    expect(cmpQty('1', '2')).toBe(-1);
    expect(cmpQty('2.0000', '2')).toBe(0);
    expect(cmpQty('3', '2.9999')).toBe(1);
  });

  it('toDecimal 可接收字符串、数字与 Decimal', () => {
    expect(toDecimal('1.25').toString()).toBe('1.25');
    expect(toDecimal(3).toString()).toBe('3');
    expect(toDecimal(toDecimal('4.5')).toString()).toBe('4.5');
  });

  it('generateOrderNo 带前缀且唯一性可期', () => {
    const first = generateOrderNo('IN');
    const second = generateOrderNo('IN');
    expect(first.startsWith('IN')).toBe(true);
    expect(first).toHaveLength(2 + 8 + 6 + 4);
    expect(first).not.toBe(second);
  });
});
