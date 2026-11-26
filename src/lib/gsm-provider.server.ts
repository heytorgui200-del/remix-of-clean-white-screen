/**
 * Integração GSMServices (painel DHRU Fusion, API v6.1).
 * Só roda no servidor: usa os segredos GSM_API_URL, GSM_API_USERNAME e GSM_API_KEY.
 * Ações usadas: accountinfo, imeiservicelist, placeimeiorder, getimeiorder.
 */
import { categorizeService, detectBrand, type ProviderField } from './gsm-mapping';

type DhruResponse = { SUCCESS?: Array<Record<string, unknown>>; ERROR?: Array<{ MESSAGE?: string; FULL_DESCRIPTION?: string }> };

function config() {
  const url = process.env['GSM_API_URL'];
  const username = process.env['GSM_API_USERNAME'];
  const key = process.env['GSM_API_KEY'];
  if (!url || !username || !key) throw new Error('A integração com a GSMServices não está configurada.');
  return { url: url.replace(/\/+$/, ''), username, key };
}

const b64 = (s: string) => btoa(unescape(encodeURIComponent(s)));
const xmlEscape = (s: string) => s.replace(/[<>&'"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c] as string));

async function call(action: string, params?: Record<string, string>): Promise<Record<string, unknown>> {
  const { url, username, key } = config();
  const body = new URLSearchParams({ username, apiaccesskey: key, action, requestformat: 'JSON' });
  if (params) {
    const xml = '<PARAMETERS>' + Object.entries(params).map(([k, v]) => `<${k}>${xmlEscape(v)}</${k}>`).join('') + '</PARAMETERS>';
    body.set('parameters', b64(xml));
  }
  const res = await fetch(`${url}/api/index.php`, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
  if (!res.ok) throw new Error(`GSMServices respondeu ${res.status}.`);
  const json = (await res.json()) as DhruResponse;
  if (json.ERROR?.length) {
    const e = json.ERROR[0];
    throw new Error(`GSMServices: ${e?.MESSAGE ?? 'erro'}${e?.FULL_DESCRIPTION ? ` — ${e.FULL_DESCRIPTION}` : ''}`);
  }
  const ok = json.SUCCESS?.[0];
  if (!ok) throw new Error('Resposta inesperada da GSMServices.');
  return ok;
}

export async function getAccountInfo() {
  const ok = await call('accountinfo');
  const info = (ok['AccountInfo'] ?? ok['AccoutInfo'] ?? {}) as { credit?: string; currency?: string };
  return { credit: Number(info.credit ?? 0), currency: info.currency ?? 'USD' };
}

const clean = (s: unknown) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

export type SyncItem = {
  provider_service_id: string; title: string; description: string; category: string; brand: string;
  group_name: string; delivery_time: string; cost_usd: number; required_fields: ProviderField[]; provider_type: string;
};

export async function fetchServiceList(): Promise<SyncItem[]> {
  const ok = await call('imeiservicelist');
  const list = (ok['LIST'] ?? {}) as Record<string, { GROUPNAME?: string; SERVICES?: Record<string, Record<string, unknown>> }>;
  const items: SyncItem[] = [];
  for (const group of Object.values(list)) {
    const groupName = clean(group.GROUPNAME);
    for (const s of Object.values(group.SERVICES ?? {})) {
      const type = String(s['SERVICETYPE'] ?? 'IMEI');
      const title = clean(s['SERVICENAME']).slice(0, 120);
      const cost = Number(s['CREDIT']);
      if (!s['SERVICEID'] || title.length < 3 || !Number.isFinite(cost) || cost <= 0) continue;
      const fields: ProviderField[] = [];
      if (type === 'IMEI') {
        const custom = s['CUSTOM'] as { customname?: string; regex?: string } | undefined;
        fields.push({ key: 'IMEI', label: clean(custom?.customname) || 'IMEI', required: true, ...(custom?.regex ? { pattern: custom.regex } : {}) });
      }
      for (const cf of (s['Requires.Custom'] as Array<{ fieldname?: string; description?: string; required?: string }> | undefined) ?? []) {
        if (!cf.fieldname) continue;
        fields.push({ key: `custom:${cf.fieldname}`, label: clean(cf.description) || cf.fieldname.replace(/_/g, ' '), required: cf.required === 'on' });
      }
      items.push({
        provider_service_id: String(s['SERVICEID']), title, description: clean(s['INFO']).slice(0, 1500),
        category: categorizeService(title, groupName, type), brand: detectBrand(title, groupName),
        group_name: groupName, delivery_time: clean(s['TIME']).slice(0, 80) || 'Consultar', cost_usd: cost,
        required_fields: fields, provider_type: type,
      });
    }
  }
  return items;
}

/** Envia o pedido. Os dados vêm de orders.provider_fields (chaves iguais a required_fields.key). */
export async function submitProviderOrder(providerServiceId: string, fields: Record<string, string>) {
  const params: Record<string, string> = { ID: providerServiceId };
  const custom: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (k === 'IMEI') params['IMEI'] = v;
    else if (k.startsWith('custom:')) custom[k.slice(7)] = v;
  }
  if (Object.keys(custom).length) params['CUSTOMFIELD'] = b64(JSON.stringify(custom));
  if (!params['IMEI']) params['QNT'] = '1';
  const ok = await call('placeimeiorder', params);
  const id = String(ok['REFERENCEID'] ?? ok['ID'] ?? '');
  if (!id) throw new Error('A GSMServices não devolveu o número do pedido.');
  return { providerOrderId: id };
}

/** DHRU: STATUS 0/1 = aguardando/processando, 3 = rejeitado, 4 = concluído. */
export async function getProviderOrderStatus(providerOrderId: string) {
  const ok = await call('getimeiorder', { ID: providerOrderId });
  const code = String(ok['STATUS'] ?? '');
  const result = clean(ok['CODE'] ?? ok['COMMENTS'] ?? '');
  const status = code === '4' ? 'completed' : code === '3' ? 'failed' : code === '1' ? 'processing' : 'pending';
  return { status: status as 'pending' | 'processing' | 'completed' | 'failed', result };
}
