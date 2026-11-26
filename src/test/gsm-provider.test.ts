import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchServiceList, getAccountInfo, getProviderOrderStatus, submitProviderOrder } from '@/lib/gsm-provider.server';

const mockedFetch = vi.fn<typeof fetch>();
function reply(list: unknown) {
  mockedFetch.mockResolvedValueOnce(new Response(JSON.stringify({ SUCCESS: [{ LIST: list }] }), { status: 200 }));
}
beforeEach(() => {
  vi.stubGlobal('fetch', mockedFetch);
  vi.stubEnv('LOVABLE_API_KEY', 'test-gateway-credential');
  vi.stubEnv('UDC_GSM_GLOBAL_SERVER_API_KEY', 'test-connection-credential');
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); mockedFetch.mockReset(); });

describe('GSM Global Server Fusion', () => {
  it('reads the nested account balance, including zero', async () => {
    reply({ AccountInfo: { credit: '0.00', currency: 'USD' } });
    expect(await getAccountInfo()).toEqual({ credit: 0, currency: 'USD' });
    expect(mockedFetch.mock.calls[0]?.[0]).toBe('https://connector-gateway.lovable.dev/udc_gsm_global_server/api/fusion');
  });
  it('maps the flat service list and keeps the supplied price and group', async () => {
    reply({ '1': { SERVICEID: 1, SERVICENAME: 'AnonySHU Tool Access Rent For 12 Hours', CREDIT: '4.00', TIME: 'Instant', GROUPNAME: 'AnonySHU Tool Access Rent' } });
    reply({ '1': { SERVICEID: 1, SERVICENAME: 'Apizu MDM Tool 3 Months Activation', CREDIT: '10.50', INFO: '', QNT: '0', MINQNT: '1', MAXQNT: '1' } });
    const services = await fetchServiceList();
    expect(services).toHaveLength(2);
    expect(services[1]).toMatchObject({ provider_service_id: 'srv-1', provider_type: 'SERVER', cost_usd: 10.5, category_slug: 'creditos-ferramentas', subcategory: 'Apizu', service_type: 'mdm' });
    expect(services[0]).toMatchObject({ provider_service_id: '1', cost_usd: 4, group_name: 'AnonySHU Tool Access Rent', delivery_time: 'Instant' });
  });
  it('refuses an empty list rather than hiding the saved catalog', async () => {
    reply({}); reply({});
    await expect(fetchServiceList()).rejects.toThrow('catálogo existente foi preservado');
  });
  it('sends documented ID and IMEI as direct form parameters and reads LIST.REFERENCEID', async () => {
    reply({ REFERENCEID: 42, STATUS: 'PENDING' });
    expect(await submitProviderOrder('1', { IMEI: '356789012345678' })).toEqual({ providerOrderId: '42' });
    const body = mockedFetch.mock.calls[0]?.[1]?.body;
    expect(body).toBeInstanceOf(URLSearchParams);
    if (!(body instanceof URLSearchParams)) throw new Error('Missing form body');
    expect(Object.fromEntries(body)).toEqual({ action: 'placeimeiorder', ID: '1', IMEI: '356789012345678' });
  });
  it.each([
    ['PENDING', 'pending'], ['PROCESSING', 'processing'], ['COMPLETED', 'completed'], ['REJECTED', 'failed'],
    ['4', 'completed'], ['3', 'failed'],
  ])('normalizes %s to %s', async (providerStatus, status) => {
    reply({ STATUS: providerStatus, CODE: 'Order result' });
    expect(await getProviderOrderStatus('42')).toEqual({ status, result: 'Order result' });
  });
  it('requires the linked connector before making a request', async () => {
    vi.stubEnv('UDC_GSM_GLOBAL_SERVER_API_KEY', '');
    await expect(getAccountInfo()).rejects.toThrow('não está configurada');
    expect(mockedFetch).not.toHaveBeenCalled();
  });
});