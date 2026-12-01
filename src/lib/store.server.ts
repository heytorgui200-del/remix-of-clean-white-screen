import { createClient, type SupabaseClient, type PostgrestError } from '@supabase/supabase-js';
import guideMap from './catalog-guide-map.json';
import type { Database } from '@/integrations/supabase/types';

// Public, read-only connection. Private operations use the authenticated middleware.
export function publicStoreClient() {
  const url = process.env['SUPABASE_URL'];
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error('A loja está temporariamente indisponível.');
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    } },
  });
}

// The Data API caps each response; stable ranges keep large supplier catalogs complete.
export async function readAllServices(db: SupabaseClient<Database>, activeOnly = false) {
  const data: Database['public']['Tables']['services']['Row'][] = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    let query = db.from('services').select('*');
    if (activeOnly) query = query.eq('active', true);
    const page = await query.order('created_at').order('id').range(offset, offset + pageSize - 1);
    if (page.error) return { data, error: page.error };
    data.push(...page.data);
    if (page.data.length < pageSize) return { data, error: null as PostgrestError | null };
  }
}

// Classificação da planilha (por id do fornecedor) anexada ao catálogo público; sobrevive às sincronizações.
const gm = guideMap as unknown as { brands: string[]; map: Record<string, [number, number, number]> };
export function withGuide<T extends { provider_service_id: string | null }>(rows: T[]) {
  return rows.map(r => { const g = r.provider_service_id ? gm.map[r.provider_service_id] : undefined; return g ? { ...r, guide: g[0], gbrand: gm.brands[g[1]] ?? '', glow: g[2] === 1 } : { ...r, guide: null, gbrand: '', glow: false }; });
}

// O que o navegador pode ver de um serviço: sem custo, margens, IDs do fornecedor nem dados de sincronização.
export function publicService<T extends Database['public']['Tables']['services']['Row']>(r: T): T {
  return { ...r, cost_usd: null, margin_pct: null, manual_price_cents: null, locked_fields: [], provider_service_id: null, provider_type: null, provider: '', synced_at: null, translated_at: null, original_description: null };
}
// Configurações públicas: sem cotação, margem e arredondamento.
export function publicSettings<T extends { usd_rate: number; default_margin_pct: number; rounding: string }>(s: T): T {
  return { ...s, usd_rate: 0, default_margin_pct: 0, rounding: 'none' };
}
