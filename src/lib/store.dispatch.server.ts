// Envio automático de pedidos à GSMServices. Usa a conexão privilegiada só depois que o chamador foi verificado.
import { driverFor } from './providers.server';
import { ProviderRejectedError } from './provider-errors';

async function admin() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return supabaseAdmin;
}

/** Envia um pedido pago. Idempotente: pedidos já enviados (provider_order_id) não são reenviados. */
export async function dispatchOrder(orderId: string) {
  const db = await admin();
  const { data: order } = await db.from('orders').select('*').eq('id', orderId).single();
  if (!order || order.provider_order_id || order.provider_submitted_at || order.refunded || order.is_demo || order.payment_method !== 'carteira' || order.status !== 'em_andamento') return { sent: false, reason: 'skip' };
  const [{ data: service }, { data: settings }] = await Promise.all([
    db.from('services').select('provider_service_id, provider').eq('id', order.service_id).single(),
    db.from('store_settings').select('demo_mode').eq('id', 1).single(),
  ]);
  if (!settings || settings.demo_mode) {
    await db.from('orders').update({ provider_status: 'demonstração — não enviado' }).eq('id', orderId);
    return { sent: false, reason: 'demo' };
  }
  if (!service?.provider_service_id) {
    await db.from('orders').update({ provider_status: 'manual' }).eq('id', orderId);
    return { sent: false, reason: 'manual' };
  }
  // Marca antes de chamar para não enviar duas vezes em cliques repetidos.
  const lock = await db.from('orders').update({ provider_status: 'enviando', provider_submitted_at: new Date().toISOString() })
    .eq('id', orderId).eq('status', 'em_andamento').eq('refunded', false).is('provider_order_id', null).is('provider_submitted_at', null).select('id');
  if (!lock.data?.length) return { sent: false, reason: 'busy' };
  try {
    const fields = (order.provider_fields ?? {}) as Record<string, string>;
    const { submitProviderOrder } = await driverFor(service.provider ?? order.provider);
    const { providerOrderId } = await submitProviderOrder(service.provider_service_id, fields);
    const saved = await db.from('orders').update({ provider_order_id: providerOrderId, provider_status: 'processando' }).eq('id', orderId);
    if (saved.error) throw new Error('Falha ao registrar confirmação');
    return { sent: true };
  } catch (e) {
    const rejected = e instanceof ProviderRejectedError;
    const reason = rejected ? 'Pedido recusado pelo fornecedor.' : 'Envio pendente de conferência com o fornecedor. Não será reenviado automaticamente.';
    console.error('dispatchOrder', orderId, rejected ? 'rejected' : 'reconciliation_required');
    const saved = await db.from('orders').update({ provider_status: rejected ? 'rejeitado' : 'aguardando_reconciliacao', provider_result: reason }).eq('id', orderId);
    if (saved.error) throw new Error('Não foi possível registrar a situação do envio.');
    await db.rpc('log_admin_action', { _action: rejected ? 'fornecedor_recusou' : 'pedido_reconciliacao', _details: { pedido: orderId } });
    if (rejected) {
      const refund = await db.rpc('refund_order', { _order_id: orderId, _reason: reason });
      if (refund.error) throw new Error('Estorno pendente de conferência.');
    }
    return { sent: false, reason };
  }
}

export async function syncOrderStatus(orderId: string) {
  const db = await admin();
  const { data: order } = await db.from('orders').select('*').eq('id', orderId).single();
  if (!order || order.status !== 'em_andamento' || order.refunded) return order;
  if (!order.provider_order_id) {
    if (order.provider_status === 'enviando' && order.provider_submitted_at && Date.now() - Date.parse(order.provider_submitted_at) > 120_000) {
      await db.from('orders').update({ provider_status: 'aguardando_reconciliacao', provider_result: 'Envio sem confirmação. O suporte deve conferir o pedido com o fornecedor antes de estornar.' }).eq('id', orderId).eq('provider_status', 'enviando').is('provider_order_id', null);
    }
    return order;
  }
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
