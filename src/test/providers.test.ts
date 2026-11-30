import { describe, expect, it } from 'vitest';
import { mapProvider2Service } from '@/lib/provider2.server';
import { priceCents } from '@/lib/gsm-mapping';
import { serviceImage } from '@/lib/service-image';

describe('second provider', () => {
  it('prefixes ids so they never collide with GSM Global', () => {
    const it2 = mapProvider2Service({ SERVICEID: 10, SERVICETYPE: 'IMEI', SERVICENAME: 'Samsung FRP', CREDIT: '2.00', CUSTOM: { customname: 'IMEI/SN', regex: '^[0-9]{1,20}$' } }, 'G');
    expect(it2?.provider_service_id).toBe('p2:10');
    expect(it2?.required_fields).toEqual([{ key: 'IMEI', label: 'IMEI/SN', required: true, pattern: '^[0-9]{1,20}$' }]);
  });
  it('asks exactly the custom fields the API lists, without IMEI for server services', () => {
    const it2 = mapProvider2Service({ SERVICEID: 1, SERVICETYPE: 'SERVER', SERVICENAME: 'MultiUnlock Tool - 12 Meses', CREDIT: '20.00', MINQNT: '1', MAXQNT: '10000', 'Requires.Custom': [{ fieldname: 'Email', description: 'Email', required: 'on' }] }, 'MultiUnlock');
    expect(it2?.required_fields).toEqual([{ key: 'custom:Email', label: 'E-mail da sua conta na ferramenta', required: true }]);
  });
  it('remote rentals without listed fields ask nothing', () => {
    expect(mapProvider2Service({ SERVICEID: 19, SERVICETYPE: 'REMOTE', SERVICENAME: 'AMT Rent (2 Hours)', CREDIT: '0.65', 'Requires.Custom': [] }, 'GSM TOOLS RENT')?.required_fields).toEqual([]);
  });
  it('applies the same 30% rule for any provider', () => {
    expect(priceCents(10, 6, 30)).toBe(7800);
  });
  it('manual image wins over the automatic logo', () => {
    expect(serviceImage({ title: 'Samsung FRP', image_url: 'https://x.com/a.png' })).toBe('https://x.com/a.png');
    expect(serviceImage({ title: 'Samsung FRP' })).toBe('https://cdn.simpleicons.org/samsung');
    expect(serviceImage({ title: 'UnlockTool 1 Year' })).toBeNull();
  });
});
