import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { readAllServices } from '@/lib/store.server';

describe('complete supplier catalog reads', () => {
  it.each([true, false])('reads all 3677 services with activeOnly=%s', async activeOnly => {
    const rows = Array.from({ length: 3677 }, (_, id) => ({ id: String(id) }));
    const range = vi.fn(async (start: number, end: number) => ({ data: rows.slice(start, end + 1), error: null }));
    const query = { select: vi.fn(), eq: vi.fn(), order: vi.fn(), range };
    query.select.mockReturnValue(query); query.eq.mockReturnValue(query); query.order.mockReturnValue(query);
    const db = { from: vi.fn(() => query) } as unknown as SupabaseClient<Database>;
    const result = await readAllServices(db, activeOnly);
    expect(result.data).toHaveLength(3677);
    expect(result.data[3676]?.id).toBe('3676');
    expect(result.error).toBeNull();
    expect(range.mock.calls).toEqual([[0, 999], [1000, 1999], [2000, 2999], [3000, 3999]]);
    expect(query.eq.mock.calls).toEqual(activeOnly ? [['active', true], ['active', true], ['active', true], ['active', true]] : []);
  });
  it('preserves query failures instead of returning a successful partial catalog', async () => {
    const error = { message: 'Database unavailable' };
    const query = { select: vi.fn(), order: vi.fn(), range: vi.fn(async () => ({ data: null, error })) };
    query.select.mockReturnValue(query); query.order.mockReturnValue(query);
    const db = { from: vi.fn(() => query) } as unknown as SupabaseClient<Database>;
    expect((await readAllServices(db)).error).toBe(error);
  });
});