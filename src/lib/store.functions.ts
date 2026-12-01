import type { TablesUpdate } from '@/integrations/supabase/types';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { orderSchema, topupSchema, serviceSchema, settingsSchema, orderStatuses, catalogSettings } from './store';

export const getCatalog = createServerFn({ method: 'GET' }).handler(async () => {
  const { publicStoreClient, readAllServices, withGuide } = await import('./store.server');
  const db = publicStoreClient();
  const [services, settings] = await Promise.all([
    readAllServices(db, true),
    db.from('store_settings').select('*').eq('id', 1).maybeSingle(),
  ]);
  const categories = await db.from('categories').select('id, name, slug, sort_order, icon, parent_id').order('sort_order').order('name');
  if (services.error || settings.error || categories.error) {
    console.error('Catalog read failed', { services: services.error, settings: settings.error });
    throw new Error('Não foi possível carregar o catálogo. Tente novamente.');
  }
  // Mais comprados: só ids e contagens dos pedidos recentes, sem nenhum dado de cliente.
  let popular: string[] = [];
  try {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const recent = await supabaseAdmin.from('orders').select('service_id').neq('status', 'cancelado').order('created_at', { ascending: false }).limit(1000);
    const count = new Map<string, number>();
    for (const r of recent.data ?? []) count.set(r.service_id, (count.get(r.service_id) ?? 0) + 1);
    popular = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([id]) => id);
  } catch (e) { console.error('popular read failed', e instanceof Error ? e.message : e); }
  return { services: withGuide(services.data), settings: catalogSettings(settings.data), categories: categories.data ?? [], popular };
});
export const placeOrder = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => orderSchema.parse(input)).handler(async ({ data, context }) => {
    // O banco copia o preço atual do serviço e debita a carteira de forma atômica. Valores do navegador não são usados.
    // Regra da loja: só se paga com saldo da carteira (recarga via PIX antes).
    if (data.paymentMethod !== 'carteira') throw new Error('Pague com o saldo da carteira. Adicione saldo antes de comprar.');
    const result = await context.supabase.rpc('place_order_v2', { _service_id: data.serviceId, _fields: data.fields, _notes: data.notes, _authorized: data.authorized, _method: data.paymentMethod });
    if (result.error || !result.data) throw new Error(result.error?.message || 'Não foi possível criar o pedido.');
    if (data.paymentMethod === 'carteira') {
      const { dispatchOrder } = await import('./store.dispatch.server');
      await dispatchOrder(result.data.id);
    }
    return result.data;
  });
export const refreshOrderStatus = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input)).handler(async ({ data, context }) => {
    // A leitura com a sessão do cliente garante que o pedido é dele (ou que é o administrador).
    const own = await context.supabase.from('orders').select('id').eq('id', data.id).maybeSingle();
    if (!own.data) throw new Error('Pedido não encontrado.');
    const { syncOrderStatus } = await import('./store.dispatch.server');
    try { await syncOrderStatus(data.id); } catch (e) { throw new Error(e instanceof Error ? e.message : 'Não foi possível consultar o fornecedor.'); }
    return { success: true };
  });
export const getMyWallet = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const [wallet, topups, transactions, orders] = await Promise.all([
    context.supabase.from('wallets').select('*').eq('user_id', context.userId).maybeSingle(),
    context.supabase.from('wallet_topups').select('*').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(50),
    context.supabase.from('wallet_transactions').select('*').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(100),
    context.supabase.from('orders').select('id, service_id, service_title, status, price_cents, created_at, provider_fields, refunded').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(100),
  ]);
  if (wallet.error || topups.error || transactions.error) throw new Error('Não foi possível carregar sua carteira.');
  return { balance_cents: wallet.data?.balance_cents ?? 0, topups: topups.data, transactions: transactions.data, orders: orders.data ?? [] };
});
export const requestTopup = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => topupSchema.parse(input)).handler(async ({ data, context }) => {
    const result = await context.supabase.rpc('request_topup', { _amount_cents: data.amountCents });
    if (result.error) throw new Error(result.error.message || 'Não foi possível criar a recarga.');
    return result.data;
  });
export const submitTopupReceipt = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ topupId: z.string().uuid(), path: z.string().min(10).max(300) }).parse(input)).handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc('submit_topup_receipt', { _topup_id: data.topupId, _path: data.path });
    if (error) throw new Error('Não foi possível vincular o comprovante da recarga.');
    return { success: true };
  });
export const reviewTopup = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ topupId: z.string().uuid(), approve: z.boolean(), adminNote: z.string().trim().max(500) }).parse(input)).handler(async ({ data, context }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (!role.data) throw new Error('Acesso restrito ao administrador.');
    const result = await context.supabase.rpc('review_topup', { _topup_id: data.topupId, _approve: data.approve, _admin_note: data.adminNote });
    if (result.error) throw new Error(result.error.message || 'Não foi possível analisar a recarga.');
    return result.data;
  });
export const getMyOrders = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const { data, error } = await context.supabase.from('orders').select('*').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(100);
  if (error) throw new Error('Não foi possível carregar seus pedidos.');
  return data;
});
export const getOrder = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input)).handler(async ({ data, context }) => {
    const result = await context.supabase.from('orders').select('*').eq('id', data.id).single();
    if (result.error) throw new Error('Pedido não encontrado ou sem permissão de acesso.');
    return result.data;
  });
export const submitReceipt = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ orderId: z.string().uuid(), path: z.string().min(10).max(300) }).parse(input)).handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc('submit_receipt', { _order_id: data.orderId, _path: data.path });
    if (error) throw new Error('Não foi possível vincular o comprovante ao pedido.');
    return { success: true };
  });
async function requireAdmin(context: { supabase: { rpc: (...a: never[]) => unknown }; userId: string }) {
  const role = await (context.supabase as unknown as { rpc: (n: string, a: object) => Promise<{ data: unknown }> }).rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (!role.data) throw new Error('Acesso restrito ao administrador.');
}
export const getAdminData = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (!role.data) return { allowed: false as const, services: [], orders: [], topups: [], customers: [], audit: [], gsm: null, p2: null, categories: [], syncRuns: [], walletTotalCents: 0 };
  const { readAllServices } = await import('./store.server');
  const [services, orders, topups, customers, audit] = await Promise.all([
    readAllServices(context.supabase),
    context.supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(500),
    context.supabase.from('wallet_topups').select('*').order('created_at', { ascending: false }).limit(200),
    context.supabase.rpc('admin_list_customers'),
    context.supabase.from('admin_audit_log').select('*').order('created_at', { ascending: false }).limit(100),
  ]);
  const [categories, syncRuns, walletTotal] = await Promise.all([
    context.supabase.from('categories').select('*').order('sort_order').order('name'),
    context.supabase.from('sync_runs').select('*').order('started_at', { ascending: false }).limit(10),
    context.supabase.rpc('admin_wallet_total'),
  ]);
  if (categories.error || syncRuns.error) throw new Error('Não foi possível carregar a administração.');
  if (services.error || orders.error || topups.error || customers.error || audit.error) throw new Error('Não foi possível carregar a administração.');
  type Balance = { credit: number; currency: string } | { error: string } | null;
  const { driverFor } = await import('./providers.server');
  const balance = async (p: 'gsm_global' | 'provider_2'): Promise<Balance> => {
    try { return await (await driverFor(p)).getAccountInfo(); } catch (e) { return { error: e instanceof Error ? e.message : 'Indisponível' }; }
  };
  const [gsm, p2] = await Promise.all([balance('gsm_global'), balance('provider_2')]);
  return { allowed: true as const, services: services.data.sort((a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title)), orders: orders.data, topups: topups.data, customers: customers.data, audit: audit.data, gsm, p2, categories: categories.data, syncRuns: syncRuns.data, walletTotalCents: Number(walletTotal.data ?? 0) };
});
export const syncGsmServices = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ provider: z.enum(['gsm_global', 'provider_2', 'all']).default('gsm_global') }).parse(input ?? {}))
  .handler(async ({ data, context }) => {
    await requireAdmin(context as never);
    const { runSync } = await import('./catalog-sync.server');
    const list = data.provider === 'all' ? (['gsm_global', 'provider_2'] as const) : [data.provider];
    const results: Array<{ provider: string; total: number; created: number; updated: number; hidden: number } | { provider: string; error: string }> = [];
    for (const p of list) {
      try { const { runId: _r, ...rest } = await runSync('manual', p); results.push(rest); }
      catch (e) { if (list.length === 1) throw e; results.push({ provider: p, error: e instanceof Error ? e.message : 'Falha' }); }
    }
    return { results };
  });
export const translateServices = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await requireAdmin(context as never);
  const { translateBatch } = await import('./catalog-sync.server');
  try { return await translateBatch(60); }
  catch (e) { console.error('Translate failed', e); throw new Error('Não foi possível traduzir agora. Tente novamente em instantes.'); }
});
const lockable = ['title', 'description', 'category', 'active', 'brand', 'delivery_time', 'required_fields', 'price'] as const;
export const updateServices = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    ids: z.array(z.string().uuid()).min(1).max(5000),
    patch: z.object({
      title: z.string().trim().min(3).max(120).optional(), description: z.string().trim().max(1500).optional(),
      category_id: z.string().uuid().optional(), active: z.boolean().optional(), featured: z.boolean().optional(),
      margin_pct: z.number().min(-50).max(1000).nullable().optional(), manual_price_cents: z.number().int().min(100).max(10000000).nullable().optional(),
      required_fields: z.array(z.object({ key: z.string().trim().min(1).max(60), label: z.string().trim().min(1).max(80), required: z.boolean(), pattern: z.string().max(100).optional() })).max(10).optional(),
      is_new: z.boolean().optional(), image_url: z.string().trim().url().max(2000).regex(/^https:\/\//).nullable().optional(),
      service_type: z.string().trim().min(2).max(30).optional(), region: z.string().trim().min(2).max(30).optional(), subcategory: z.string().trim().max(60).optional(),
    }),
  }).parse(input)).handler(async ({ data, context }) => {
    await requireAdmin(context as never);
    const { patch } = data;
    const values = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) as TablesUpdate<'services'>;
    const locks: string[] = [];
    if (patch.title !== undefined) locks.push('title');
    if (patch.description !== undefined) locks.push('description');
    if (patch.active !== undefined) { locks.push('active'); values.is_new = false; }
    if (patch.required_fields !== undefined) locks.push('required_fields');
    for (const k of ['service_type', 'region', 'subcategory'] as const) if (patch[k] !== undefined) locks.push(k);
    if (patch.category_id !== undefined) {
      const cat = await context.supabase.from('categories').select('name').eq('id', patch.category_id).single();
      if (cat.error) throw new Error('Categoria não encontrada.');
      values.category = cat.data.name; locks.push('category');
    }
    void lockable;
    for (let i = 0; i < data.ids.length; i += 200) {
      const ids = data.ids.slice(i, i + 200);
      if (locks.length) {
        const cur = await context.supabase.from('services').select('id, locked_fields').in('id', ids);
        if (cur.error) throw new Error('Não foi possível ler os serviços.');
        const groups = new Map<string, string[]>();
        for (const r of cur.data) { const merged = [...new Set([...r.locked_fields, ...locks])].sort(); const k = merged.join(','); groups.set(k, [...(groups.get(k) ?? []), r.id]); }
        for (const [k, gids] of groups) {
          const r = await context.supabase.from('services').update({ ...values, locked_fields: k ? k.split(',') : [] }).in('id', gids);
          if (r.error) throw new Error('Não foi possível salvar os serviços.');
        }
      } else {
        const r = await context.supabase.from('services').update(values).in('id', ids);
        if (r.error) throw new Error('Não foi possível salvar os serviços.');
      }
    }
    if (patch.margin_pct !== undefined || patch.manual_price_cents !== undefined || patch.category_id !== undefined) await context.supabase.rpc('admin_recalc_prices');
    await context.supabase.rpc('log_admin_action', { _action: 'editar_servicos', _details: { quantidade: data.ids.length, campos: Object.keys(patch) } });
    return { updated: data.ids.length };
  });
export const saveCategory = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    id: z.string().uuid().optional(), name: z.string().trim().min(2).max(60), slug: z.string().trim().regex(/^[a-z0-9-]{2,40}$/),
    sort_order: z.number().int().min(0).max(9999), icon: z.string().trim().max(30), parent_id: z.string().uuid().nullable(),
    margin_pct: z.number().min(-50).max(1000).nullable(),
  }).parse(input)).handler(async ({ data, context }) => {
    await requireAdmin(context as never);
    const { id, ...values } = data;
    if (id && values.parent_id === id) throw new Error('Uma categoria não pode ser pai dela mesma.');
    const r = id ? await context.supabase.from('categories').update(values).eq('id', id) : await context.supabase.from('categories').insert(values);
    if (r.error) throw new Error(r.error.code === '23505' ? 'Já existe uma categoria com esse identificador.' : 'Não foi possível salvar a categoria.');
    if (id) await context.supabase.from('services').update({ category: values.name }).eq('category_id', id);
    await context.supabase.rpc('admin_recalc_prices');
    return { success: true };
  });
export const recalcPrices = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await requireAdmin(context as never);
  const result = await context.supabase.rpc('admin_recalc_prices');
  if (result.error) throw new Error(result.error.message);
  return { updated: result.data };
});
export const adjustBalance = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid(), amountCents: z.number().int().refine(v => v !== 0), reason: z.string().trim().min(3).max(200) }).parse(input)).handler(async ({ data, context }) => {
    await requireAdmin(context as never);
    const result = await context.supabase.rpc('admin_adjust_balance', { _user_id: data.userId, _amount_cents: data.amountCents, _reason: data.reason });
    if (result.error) throw new Error(result.error.message);
    return { balance: result.data };
  });
export const setCustomerBlocked = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid(), blocked: z.boolean() }).parse(input)).handler(async ({ data, context }) => {
    await requireAdmin(context as never);
    const result = await context.supabase.rpc('admin_set_blocked', { _user_id: data.userId, _blocked: data.blocked });
    if (result.error) throw new Error(result.error.message);
    return { success: true };
  });
export const refundOrder = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), reason: z.string().trim().max(500) }).parse(input)).handler(async ({ data, context }) => {
    await requireAdmin(context as never);
    const result = await context.supabase.rpc('refund_order', { _order_id: data.id, _reason: data.reason || 'Cancelado pelo administrador' });
    if (result.error) throw new Error(result.error.message);
    return { success: true };
  });
export const resendOrder = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input)).handler(async ({ data, context }) => {
    await requireAdmin(context as never);
    const { dispatchOrder } = await import('./store.dispatch.server');
    return dispatchOrder(data.id);
  });
export const saveService = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => serviceSchema.parse(input)).handler(async ({ data, context }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (!role.data) throw new Error('Acesso restrito ao administrador.');
    const { id, ...values } = data;
    const result = id ? await context.supabase.from('services').update(values).eq('id', id).select('id').single() : await context.supabase.from('services').insert(values).select('id').single();
    if (result.error) throw new Error('Não foi possível salvar o serviço.');
    if (values.margin_pct !== null) await context.supabase.rpc('admin_recalc_prices');
    await context.supabase.rpc('log_admin_action', { _action: 'salvar_servico', _details: { servico: values.title, preco: values.price_cents, margem: values.margin_pct ?? null } });
    return result.data;
  });
export const updateOrderStatus = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), status: z.enum(orderStatuses), admin_note: z.string().trim().max(1500) }).parse(input)).handler(async ({ data, context }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (!role.data) throw new Error('Acesso restrito ao administrador.');
    const { error } = await context.supabase.from('orders').update({ status: data.status, admin_note: data.admin_note }).eq('id', data.id);
    if (error) throw new Error('Não foi possível atualizar o pedido.');
    // PIX aprovado pelo administrador → o pedido segue automaticamente para a GSMServices.
    if (data.status === 'em_andamento') { const { dispatchOrder } = await import('./store.dispatch.server'); await dispatchOrder(data.id); }
    return { success: true };
  });
export const saveSettings = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => settingsSchema.parse(input)).handler(async ({ data, context }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (!role.data) throw new Error('Acesso restrito ao administrador.');
    if (!data.demo_mode && data.pix_key.includes('TESTE')) throw new Error('Informe uma chave PIX real antes de sair do modo de teste.');
    const result = await context.supabase.from('store_settings').update(data).eq('id', 1).select('id').single();
    if (result.error) throw new Error('Não foi possível salvar as configurações.');
    await context.supabase.rpc('log_admin_action', { _action: 'salvar_configuracoes', _details: { cotacao: data.usd_rate, margem: data.default_margin_pct, demo: data.demo_mode, arredondamento: data.rounding } });
    await context.supabase.rpc('admin_recalc_prices');
    return { success: true };
  });

/** Público: avisa antes do pagamento se o fornecedor desativou o serviço ou mudou o custo. Não altera o preço cobrado. */
export const checkServiceLive = createServerFn({ method: 'POST' })
  .inputValidator((d: unknown) => z.object({ serviceId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { createClient } = await import('@supabase/supabase-js');
    const key = process.env['SUPABASE_PUBLISHABLE_KEY']!;
    const sb = createClient(process.env['SUPABASE_URL']!, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith('sb_') && h.get('Authorization') === `Bearer ${key}`) h.delete('Authorization'); h.set('apikey', key); return fetch(input, { ...init, headers: h }); } } });
    const { data: svc } = await sb.from('services').select('provider_service_id, cost_usd, provider').eq('id', data.serviceId).maybeSingle();
    if (!svc?.provider_service_id) return { status: 'ok' as const };
    try {
      const { driverFor } = await import('./providers.server');
      const { getLiveService } = await driverFor(svc.provider);
      const live = await getLiveService(svc.provider_service_id);
      if (!live.active) return { status: 'inactive' as const };
      if (live.cost !== null && svc.cost_usd !== null && Math.abs(live.cost - Number(svc.cost_usd)) > 0.001) return { status: 'changed' as const };
      return { status: 'ok' as const };
    } catch (e) { console.error('checkServiceLive', e); return { status: 'unknown' as const }; }
  });

/** Aplica uma margem única a todos os serviços: vira a margem global e limpa margens próprias de serviços e categorias. */
export const setMarginForAll = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ margin: z.number().min(0).max(1000) }).parse(input)).handler(async ({ data, context }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (!role.data) throw new Error('Acesso restrito ao administrador.');
    const a = await context.supabase.from('store_settings').update({ default_margin_pct: data.margin }).eq('id', 1);
    const b = await context.supabase.from('services').update({ margin_pct: null }).not('margin_pct', 'is', null);
    const c = await context.supabase.from('categories').update({ margin_pct: null }).not('margin_pct', 'is', null);
    if (a.error || b.error || c.error) throw new Error('Não foi possível aplicar a margem.');
    await context.supabase.rpc('log_admin_action', { _action: 'margem_todos', _details: { margem: data.margin } });
    await context.supabase.rpc('admin_recalc_prices');
    return { success: true };
  });
