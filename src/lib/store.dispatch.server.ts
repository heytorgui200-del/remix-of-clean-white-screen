// Envio automático de pedidos à GSMServices. Usa a conexão privilegiada só depois que o chamador foi verificado.
import { driverFor } from './providers.server';

async function admin() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return supabaseAdmin;
}

/** Envia um pedido pago. Idempotente: pedidos já enviados (provider_order_id) não são reenviados. */
export async function dispatchOrder(orderId: string) {
  const db = await admin();
  const { data: order } = await db.from('orders').select('*').eq('id', orderId).single();
  if (!order || order.provider_order_id || order.status !== 'em_andamento') return { sent: false, reason: 'skip' };
  const [{ data: service }, { data: settings }] = await Promise.all([
    db.from('services').select('provider_service_id, provider').eq('id', order.service_id).single(),
    db.from('store_settings').select('demo_mode').eq('id', 1).single(),
  ]);
  if (settings?.demo_mode) {
    await db.from('orders').update({ provider_status: 'demonstração — não enviado' }).eq('id', orderId);
    return { sent: false, reason: 'demo' };
  }
  if (!service?.provider_service_id) {
    await db.from('orders').update({ provider_status: 'manual' }).eq('id', orderId);
    return { sent: false, reason: 'manual' };
  }
  // Marca antes de chamar para não enviar duas vezes em cliques repetidos.
  const lock = await db.from('orders').update({ provider_status: 'enviando', provider_submitted_at: new Date().toISOString() })
    .eq('id', orderId).is('provider_order_id', null).neq('provider_status', 'enviando').select('id');
  if (!lock.data?.length) return { sent: false, reason: 'busy' };
  try {
    const fields = (order.provider_fields ?? {}) as Record<string, string>;
    const { submitProviderOrder } = await driverFor(service.provider ?? order.provider);
    const { providerOrderId } = await submitProviderOrder(service.provider_service_id, fields);
    await db.from('orders').update({ provider_order_id: providerOrderId, provider_status: 'processando' }).eq('id', orderId);
    return { sent: true };
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Falha ao enviar';
    console.error('dispatchOrder', orderId, msg);
    await db.from('orders').update({ provider_status: 'falhou', provider_result: msg.slice(0, 1000) }).eq('id', orderId);
    await db.rpc('refund_order', { _order_id: orderId, _reason: `Não enviado ao fornecedor: ${msg}`.slice(0, 1500) });
    return { sent: false, reason: msg };
  }
}

export async function syncOrderStatus(orderId: string) {
  const db = await admin();
  const { data: order } = await db.from('orders').select('*').eq('id', orderId).single();
  if (!order?.provider_order_id || order.status !== 'em_andamento') return order;
  const { getProviderOrderStatus } = await driverFor(order.provider);
  const st = await getProviderOrderStatus(order.provider_order_id);
  if (st.status === 'completed') {
    await db.from('orders').update({ status: 'concluido', provider_status: 'concluído', provider_result: st.result.slice(0, 2000) }).eq('id', orderId);
  } else if (st.status === 'failed') {
    await db.from('orders').update({ provider_status: 'rejeitado', provider_result: st.result.slice(0, 2000) }).eq('id', orderId);
    await db.rpc('refund_order', { _order_id: orderId, _reason: `Rejeitado pelo fornecedor: ${st.result}`.slice(0, 1500) });
  } else {
    await db.from('orders').update({ provider_status: st.status === 'processing' ? 'processando' : 'aguardando fornecedor' }).eq('id', orderId);
  }
  const { data } = await db.from('orders').select('*').eq('id', orderId).single();
  return data;
}
