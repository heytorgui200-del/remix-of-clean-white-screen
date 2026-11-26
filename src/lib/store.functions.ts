import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { orderSchema, topupSchema, serviceSchema, settingsSchema, orderStatuses, catalogSettings } from './store';

export const getCatalog = createServerFn({ method: 'GET' }).handler(async () => {
  const { publicStoreClient, readAllServices } = await import('./store.server');
  const db = publicStoreClient();
  const [services, settings] = await Promise.all([
    readAllServices(db, true),
    db.from('store_settings').select('*').eq('id', 1).maybeSingle(),
  ]);
  if (services.error || settings.error) {
    console.error('Catalog read failed', { services: services.error, settings: settings.error });
    throw new Error('Não foi possível carregar o catálogo. Tente novamente.');
  }
  return { services: services.data, settings: catalogSettings(settings.data) };
});
export const placeOrder = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => orderSchema.parse(input)).handler(async ({ data, context }) => {
    // O banco copia o preço atual do serviço e debita a carteira de forma atômica. Valores do navegador não são usados.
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
  const [wallet, topups, transactions] = await Promise.all([
    context.supabase.from('wallets').select('*').eq('user_id', context.userId).maybeSingle(),
    context.supabase.from('wallet_topups').select('*').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(50),
    context.supabase.from('wallet_transactions').select('*').eq('user_id', context.userId).order('created_at', { ascending: false }).limit(100),
  ]);
  if (wallet.error || topups.error || transactions.error) throw new Error('Não foi possível carregar sua carteira.');
  return { balance_cents: wallet.data?.balance_cents ?? 0, topups: topups.data, transactions: transactions.data };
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
  if (!role.data) return { allowed: false as const, services: [], orders: [], topups: [], customers: [], audit: [], gsm: null };
  const { readAllServices } = await import('./store.server');
  const [services, orders, topups, customers, audit] = await Promise.all([
    readAllServices(context.supabase),
    context.supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(500),
    context.supabase.from('wallet_topups').select('*').order('created_at', { ascending: false }).limit(200),
    context.supabase.rpc('admin_list_customers'),
    context.supabase.from('admin_audit_log').select('*').order('created_at', { ascending: false }).limit(100),
  ]);
  if (services.error || orders.error || topups.error || customers.error || audit.error) throw new Error('Não foi possível carregar a administração.');
  let gsm: { credit: number; currency: string } | { error: string } | null = null;
  try { const { getAccountInfo } = await import('./gsm-provider.server'); gsm = await getAccountInfo(); }
  catch (e) { gsm = { error: e instanceof Error ? e.message : 'Indisponível' }; }
  return { allowed: true as const, services: services.data.sort((a, b) => a.category.localeCompare(b.category) || a.title.localeCompare(b.title)), orders: orders.data, topups: topups.data, customers: customers.data, audit: audit.data, gsm };
});
export const syncGsmServices = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await requireAdmin(context as never);
  const { fetchServiceList } = await import('./gsm-provider.server');
  const items = await fetchServiceList();
  const result = await context.supabase.rpc('admin_sync_services', { _items: items });
  if (result.error) throw new Error(result.error.message || 'Não foi possível salvar os serviços.');
  return { total: items.length, ...(result.data as { created: number; updated: number; hidden: number }) };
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
    await context.supabase.rpc('log_admin_action', { _action: 'salvar_configuracoes', _details: { cotacao: data.usd_rate, margem: data.default_margin_pct, demo: data.demo_mode } });
    return { success: true };
  });
