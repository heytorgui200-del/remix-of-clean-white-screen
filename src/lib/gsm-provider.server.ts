/**
 * GSM Global Server: endpoint Fusion com autenticação gerenciada pelo conector.
 * Só roda no servidor; nenhuma credencial é enviada ao navegador.
 * Ações usadas: accountinfo, imeiservicelist, placeimeiorder, getimeiorder.
 */
import { categorizeService, inferFields, detectBrand, detectRegion, detectTool, mainCategorySlug, serviceType, type ProviderField } from './gsm-mapping';

type DhruResponse = { SUCCESS?: Array<Record<string, unknown>>; ERROR?: Array<{ MESSAGE?: string; FULL_DESCRIPTION?: string }> };

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/udc_gsm_global_server/api/fusion';

const b64 = (s: string) => btoa(unescape(encodeURIComponent(s)));
async function call(action: string, params?: Record<string, string>): Promise<Record<string, unknown>> {
  const gatewayKey = process.env['LOVABLE_API_KEY'];
  const connectionKey = process.env['UDC_GSM_GLOBAL_SERVER_API_KEY'];
  if (!gatewayKey || !connectionKey) throw new Error('A conexão com o GSM Global Server não está configurada.');
  const body = new URLSearchParams({ action, ...params });
  const res = await fetch(GATEWAY_URL, {
    method: 'POST', body, redirect: 'manual',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json',
      Authorization: `Bearer ${gatewayKey}`, 'X-Connection-Api-Key': connectionKey,
    },
  });
  if (!res.ok) {
    // Preserve the provider error while removing any echoed credentials.
    const detail = (await res.text()).replaceAll(gatewayKey, '[oculto]').replaceAll(connectionKey, '[oculto]');
    console.error('GSM Global Server', res.status, detail);
    throw new Error(`GSM Global Server respondeu ${res.status}: ${detail}`);
  }
  const json = (await res.json()) as DhruResponse;
  if (json.ERROR?.length) {
    const e = json.ERROR[0];
    throw new Error(`GSM Global Server: ${e?.MESSAGE ?? 'erro'}${e?.FULL_DESCRIPTION ? ` — ${e.FULL_DESCRIPTION}` : ''}`);
  }
  const ok = json.SUCCESS?.[0];
  if (!ok) throw new Error('Resposta inesperada do GSM Global Server.');
  return ok;
}

export async function getAccountInfo() {
  const ok = await call('accountinfo');
  const list = (ok['LIST'] ?? ok) as Record<string, unknown>;
  const info = (list['AccountInfo'] ?? list['AccoutInfo'] ?? {}) as { credit?: string; balance?: string; currency?: string };
  const credit = Number(info.credit ?? info.balance);
  if (!Number.isFinite(credit)) throw new Error('Saldo inválido retornado pelo GSM Global Server.');
  return { credit, currency: info.currency ?? 'USD' };
}

const clean = (s: unknown) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

export type SyncItem = {
  provider_service_id: string; title: string; description: string; category: string; brand: string;
  group_name: string; delivery_time: string; cost_usd: number; required_fields: ProviderField[]; provider_type: string;
  category_slug: string; subcategory: string; service_type: string; region: string; min_qty: number | null; max_qty: number | null;
};

export async function fetchServiceList(): Promise<SyncItem[]> {
  const items = [...await fetchImeiServices(), ...await fetchServerServices()];
  if (!items.length) throw new Error('O fornecedor não retornou serviços com preço válido; o catálogo existente foi preservado.');
  return items;
}

/** Serviços de servidor: os IDs se repetem com os de IMEI, por isso recebem o prefixo "srv-". */
async function fetchServerServices(): Promise<SyncItem[]> {
  const ok = await call('getserverservicelist');
  const list = (ok['LIST'] ?? {}) as Record<string, Record<string, unknown>>;
  const items: SyncItem[] = [];
  for (const s of Object.values(list)) {
    const title = clean(s['SERVICENAME']).replace(/[\u2705\ufe0f]/g, '').trim().slice(0, 120);
    const cost = Number(s['CREDIT']);
    if (!s['SERVICEID'] || title.length < 3 || !Number.isFinite(cost) || cost <= 0) continue;
    const fields: ProviderField[] = [{ key: 'custom:username', label: 'Usuário ou e-mail da sua conta na ferramenta', required: true }];
    const minQ = Number(s['MINQNT']) || null; const maxQ = Number(s['MAXQNT']) || null;
    if (String(s['QNT']) === '1' && (maxQ ?? 2) > 1) fields.push({ key: 'QNT', label: `Quantidade${minQ || maxQ ? ` (${minQ ?? 1} a ${maxQ ?? '∞'})` : ''}`, required: true, pattern: '^\\d+$' });
    items.push({
      provider_service_id: `srv-${s['SERVICEID']}`, title, description: clean(s['INFO']).slice(0, 1500),
      category: categorizeService(title, '', 'SERVER'), category_slug: mainCategorySlug(title, '', 'SERVER'), brand: detectBrand(title, ''),
      subcategory: detectTool(title), service_type: serviceType(title), region: detectRegion(title),
      group_name: 'Servidor', delivery_time: 'Consultar', cost_usd: cost, required_fields: fields, provider_type: 'SERVER',
      min_qty: minQ, max_qty: maxQ,
    });
  }
  return items;
}

async function fetchImeiServices(): Promise<SyncItem[]> {
  const ok = await call('imeiservicelist');
  const list = (ok['LIST'] ?? {}) as Record<string, Record<string, unknown>>;
  const items: SyncItem[] = [];
  for (const group of Object.values(list)) {
    // Global Server returns a flat list; also accept grouped Fusion responses.
    const services = group['SERVICEID'] ? [group] : Object.values((group['SERVICES'] ?? {}) as Record<string, Record<string, unknown>>);
    for (const s of services) {
      const groupName = clean(s['GROUPNAME'] ?? group['GROUPNAME']);
      const type = String(s['SERVICETYPE'] ?? 'IMEI');
      const title = clean(s['SERVICENAME']).slice(0, 120);
      const cost = Number(s['CREDIT']);
      if (!s['SERVICEID'] || title.length < 3 || !Number.isFinite(cost) || cost <= 0) continue;
      const custom = s['CUSTOM'] as { customname?: string; regex?: string } | undefined;
      const fields: ProviderField[] = custom?.customname
        ? [{ key: 'IMEI', label: clean(custom.customname), required: true, ...(custom.regex ? { pattern: custom.regex } : {}) }]
        : inferFields(title, groupName, type);
      for (const cf of (s['Requires.Custom'] as Array<{ fieldname?: string; description?: string; required?: string }> | undefined) ?? []) {
        if (!cf.fieldname) continue;
        fields.push({ key: `custom:${cf.fieldname}`, label: clean(cf.description) || cf.fieldname.replace(/_/g, ' '), required: cf.required === 'on' });
      }
      items.push({
        provider_service_id: String(s['SERVICEID']), title, description: clean(s['INFO']).slice(0, 1500),
        category: categorizeService(title, groupName, type), brand: detectBrand(title, groupName),
        group_name: groupName, delivery_time: clean(s['TIME']).slice(0, 80) || 'Consultar', cost_usd: cost,
        required_fields: fields, provider_type: type, category_slug: mainCategorySlug(title, groupName, type), min_qty: null,
        service_type: serviceType(title, groupName), region: detectRegion(title, groupName),
        subcategory: mainCategorySlug(title, groupName, type) === 'servicos-imei' ? detectBrand(title, groupName) : detectTool(title, groupName), max_qty: null,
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
  const list = (ok['LIST'] ?? ok) as Record<string, unknown>;
  const id = String(list['REFERENCEID'] ?? list['ID'] ?? '');
  if (!id) throw new Error('O GSM Global Server não devolveu o número do pedido.');
  return { providerOrderId: id };
}

/** DHRU: STATUS 0/1 = aguardando/processando, 3 = rejeitado, 4 = concluído. */
export async function getProviderOrderStatus(providerOrderId: string) {
  const ok = await call('getimeiorder', { ID: providerOrderId });
  const list = (ok['LIST'] ?? ok) as Record<string, unknown>;
  const code = String(list['STATUS'] ?? '').toUpperCase();
  const result = clean(list['CODE'] ?? list['RESULT'] ?? list['COMMENTS'] ?? '');
  const status = ['4', 'COMPLETED', 'SUCCESS'].includes(code) ? 'completed'
    : ['3', 'REJECTED', 'FAILED', 'CANCELLED'].includes(code) ? 'failed'
    : ['1', 'PROCESSING', 'IN_PROGRESS'].includes(code) ? 'processing' : 'pending';
  return { status: status as 'pending' | 'processing' | 'completed' | 'failed', result };
}

/** Confere na hora se o serviço segue ativo e qual o custo atual (REST v1 para IMEI; lista de servidor para "srv-"). */
export async function getLiveService(providerServiceId: string): Promise<{ active: boolean; cost: number | null }> {
  if (providerServiceId.startsWith('srv-')) {
    const ok = await call('getserverservicelist');
    const list = Object.values((ok['LIST'] ?? {}) as Record<string, Record<string, unknown>>);
    const s = list.find(x => `srv-${x['SERVICEID']}` === providerServiceId);
    return { active: !!s, cost: s ? Number(s['CREDIT']) : null };
  }
  const gatewayKey = process.env['LOVABLE_API_KEY'];
  const connectionKey = process.env['UDC_GSM_GLOBAL_SERVER_API_KEY'];
  if (!gatewayKey || !connectionKey) throw new Error('A conexão com o GSM Global Server não está configurada.');
  const res = await fetch(`https://connector-gateway.lovable.dev/udc_gsm_global_server/api/v1/services/${encodeURIComponent(providerServiceId)}`, {
    redirect: 'manual', headers: { Accept: 'application/json', Authorization: `Bearer ${gatewayKey}`, 'X-Connection-Api-Key': connectionKey },
  });
  if (res.status === 404) return { active: false, cost: null };
  if (!res.ok) throw new Error(`GSM Global Server respondeu ${res.status}`);
  const j = (await res.json()) as { data?: { is_active?: boolean; price?: number } };
  return { active: j.data?.is_active !== false, cost: typeof j.data?.price === 'number' ? j.data.price : null };
}
