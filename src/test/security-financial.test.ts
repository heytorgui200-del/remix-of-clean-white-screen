import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHmac } from 'node:crypto';
import { ProviderRejectedError, providerError } from '@/lib/provider-errors';

const mocks = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), driver: vi.fn(), submit: vi.fn() }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: { from: mocks.from, rpc: mocks.rpc } }));
vi.mock('@/lib/providers.server', () => ({ driverFor: mocks.driver }));
import { dispatchOrder } from '@/lib/store.dispatch.server';
import { settlePixCharge, webhookSecretOk, webhookSignatureOk } from '@/lib/abacatepay.server';

function chain(result: unknown) {
  const q: Record<string, unknown> = {};
  for (const name of ['select', 'eq', 'is', 'neq', 'update']) q[name] = vi.fn(() => q);
  q['single'] = vi.fn(async () => result);
  q['maybeSingle'] = vi.fn(async () => result);
  q['then'] = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return q;
}
const order = { id: 'order-a', service_id: 'service-a', status: 'em_andamento', payment_method: 'carteira', refunded: false, is_demo: false, provider_fields: {}, provider_order_id: null, provider_submitted_at: null, provider: 'gsm_global' };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.rpc.mockResolvedValue({ data: {}, error: null });
  mocks.driver.mockResolvedValue({ submitProviderOrder: mocks.submit });
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

function prepareDispatch() {
  mocks.from.mockReturnValueOnce(chain({ data: order }));
  mocks.from.mockReturnValueOnce(chain({ data: { provider_service_id: '1', provider: 'gsm_global' } }));
  mocks.from.mockReturnValueOnce(chain({ data: { demo_mode: false } }));
  mocks.from.mockReturnValueOnce(chain({ data: [{ id: order.id }], error: null }));
  mocks.from.mockImplementation(() => chain({ error: null }));
}

describe('Supplier financial safety', () => {
  it('does not refund a timeout that could have accepted the order', async () => {
    prepareDispatch();
    mocks.submit.mockRejectedValue(new DOMException('Timeout', 'TimeoutError'));
    expect(await dispatchOrder(order.id)).toMatchObject({ sent: false });
    expect(mocks.rpc).not.toHaveBeenCalledWith('refund_order', expect.anything());
    expect(mocks.rpc).toHaveBeenCalledWith('log_admin_action', expect.objectContaining({ _action: 'pedido_reconciliacao' }));
  });
  it('refunds only explicit non-acceptance', async () => {
    prepareDispatch(); mocks.submit.mockRejectedValue(new ProviderRejectedError());
    await dispatchOrder(order.id);
    expect(mocks.rpc).toHaveBeenCalledWith('refund_order', expect.objectContaining({ _order_id: order.id }));
  });
  it.each([
    { provider_submitted_at: '2026-12-01T00:00:00Z' },
    { provider_order_id: 'supplier-42' }, { refunded: true }, { is_demo: true }, { payment_method: 'pix' },
  ])('never sends an ineligible order again: %j', async (patch) => {
    mocks.from.mockReturnValue(chain({ data: { ...order, ...patch } }));
    await dispatchOrder(order.id);
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it('does not send when another request won the database claim', async () => {
    prepareDispatch();
    mocks.from.mockReset();
    mocks.from.mockReturnValueOnce(chain({ data: order }))
      .mockReturnValueOnce(chain({ data: { provider_service_id: '1' } }))
      .mockReturnValueOnce(chain({ data: { demo_mode: false } }))
      .mockReturnValueOnce(chain({ data: [] }));
    expect(await dispatchOrder(order.id)).toMatchObject({ reason: 'busy' });
    expect(mocks.submit).not.toHaveBeenCalled();
  });
  it('does not refund if supplier accepted but saving confirmation failed', async () => {
    mocks.submit.mockResolvedValue({ providerOrderId: '42' });
    mocks.from.mockImplementationOnce(() => chain({ data: order }))
      .mockImplementationOnce(() => chain({ data: { provider_service_id: '1' } }))
      .mockImplementationOnce(() => chain({ data: { demo_mode: false } }))
      .mockImplementationOnce(() => chain({ data: [{ id: order.id }] }))
      .mockImplementationOnce(() => chain({ error: { message: 'unavailable' } }));
    mocks.from.mockImplementation(() => chain({ error: null }));
    await dispatchOrder(order.id);
    expect(mocks.rpc).not.toHaveBeenCalledWith('refund_order', expect.anything());
    expect(mocks.rpc).toHaveBeenCalledWith('log_admin_action', expect.objectContaining({ _action: 'pedido_reconciliacao' }));
  });
  it('treats unknown supplier errors as ambiguous', () => {
    expect(providerError('Unexpected response')).not.toBeInstanceOf(ProviderRejectedError);
    expect(providerError('Insufficient balance')).toBeInstanceOf(ProviderRejectedError);
  });
});

describe('PIX confirmation and replay boundaries', () => {
  it('never credits based on unpaid provider status', async () => {
    mocks.from.mockReturnValue(chain({ data: { id: 'charge-a', status: 'pendente', credited_at: null } }));
    vi.stubEnv('ABACATEPAY_API_KEY', 'test-only');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { status: 'PENDING' } }))));
    await settlePixCharge('pix-a');
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('skips already credited webhook retries', async () => {
    mocks.from.mockReturnValue(chain({ data: { credited_at: '2026-12-01T00:00:00Z' } }));
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    for (let i = 0; i < 10; i++) await settlePixCharge('pix-a');
    expect(mocks.rpc).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
  });
  it('does not credit an unknown charge', async () => {
    mocks.from.mockReturnValue(chain({ data: null }));
    await settlePixCharge('foreign-charge');
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('rejects missing and incorrect secrets, including unequal lengths', () => {
    vi.stubEnv('ABACATEPAY_WEBHOOK_SECRET', 'test-webhook-secret');
    expect(webhookSecretOk('')).toBe(false);
    expect(webhookSecretOk('x')).toBe(false);
    expect(webhookSecretOk('test-webhook-secret')).toBe(true);
    vi.stubEnv('ABACATEPAY_WEBHOOK_SECRET', '');
    expect(webhookSecretOk('test-webhook-secret')).toBe(false);
  });
  it('rejects a signature not belonging to the body', () => {
    const forged = createHmac('sha256', 'wrong-key').update('{"data":{}}').digest('base64');
    expect(webhookSignatureOk('{"data":{}}', forged)).toBe(false);
    expect(webhookSignatureOk('{"data":{}}', '')).toBe(false);
  });
});