import { describe, expect, it } from 'vitest';
import { safeReturnPath } from '@/lib/navigation';

describe('Return to the application after login', () => {
  it('preserves the order page and search parameters', () => {
    expect(safeReturnPath('/pedido/123?origem=loja')).toBe('/pedido/123?origem=loja');
  });
  it('rejects an external protocol-relative destination', () => {
    expect(safeReturnPath('//example.com')).toBeUndefined();
  });
  it('rejects backslash destinations', () => {
    expect(safeReturnPath('/\\example.com')).toBeUndefined();
  });
});