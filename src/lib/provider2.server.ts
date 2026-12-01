/**
 * Segundo fornecedor (painel DHRU Fusion). Credenciais em PROVIDER2_* (só no servidor).
 * Os dados que cada serviço pede vêm da própria API (CUSTOM e Requires.Custom).
 */
import { categorizeService, inferFields, detectBrand, detectRegion, detectTool, mainCategorySlug, serviceType, type ProviderField } from './gsm-mapping';
import type { SyncItem } from './gsm-provider.server';
import { providerError } from './provider-errors';

type DhruResponse = { SUCCESS?: Array<Record<string, unknown>>; ERROR?: Array<{ MESSAGE?: string; FULL_DESCRIPTION?: string }> };
const clean = (s: unknown) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/[\u2705\ufe0f\u2764]/g, '').replace(/\s+/g, ' ').trim();
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s)));

function creds() {
  const url = process.env['PROVIDER2_API_URL']; const key = process.env['PROVIDER2_API_KEY']; const user = process.env['PROVIDER2_USERNAME'];
  if (!url || !key || !user) throw new Error('A conexão com a Nova API não está configurada.');
  const base = url.replace(/\/+$/, '');
  return { endpoint: /\.php$/.test(base) ? base : `${base}/api/index.php`, key, user };
}

async function call(action: string, params?: Record<string, string>): Promise<Record<string, unknown>> {
  const { endpoint, key, user } = creds();
  const body = new URLSearchParams({ username: user, apiaccesskey: key, action, requestformat: 'JSON', ...params });
  const res = await fetch(endpoint, { method: 'POST', body, redirect: 'manual', signal: AbortSignal.timeout(30_000), headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json', 'User-Agent': 'QuebrouFRP/1.0' } });
  const text = (await res.text()).replaceAll(key, '[oculto]');
  if (!res.ok) { console.error('Nova API HTTP', res.status); throw new Error('Não foi possível confirmar a resposta do fornecedor.'); }
  let json: DhruResponse;
  try { json = JSON.parse(text) as DhruResponse; } catch { throw new Error('Resposta inválida da Nova API.'); }
  if (json.ERROR?.length) { const e = json.ERROR[0]; throw providerError(`${e?.MESSAGE ?? ''} ${e?.FULL_DESCRIPTION ?? ''}`); }
  const ok = json.SUCCESS?.[0];
  if (!ok) throw new Error('Resposta inesperada da Nova API.');
  return ok;
}

export async function getAccountInfo() {
  const ok = await call('accountinfo');
  const info = (ok['AccountInfo'] ?? ok['AccoutInfo'] ?? (ok['LIST'] as Record<string, unknown> | undefined)?.['AccountInfo'] ?? {}) as { credit?: string; currency?: string };
  const credit = Number(info.credit);
  if (!Number.isFinite(credit)) throw new Error('Saldo inválido retornado pela Nova API.');
  return { credit, currency: info.currency ?? 'USD' };
}

const fieldLabels: Array<[RegExp, string]> = [
  [/^(user_?or_?email|user_?email|serial_?email)$/i, 'Usuário ou e-mail da sua conta na ferramenta'],
  [/^(e-?mail|email_?cuenta)$/i, 'E-mail da sua conta na ferramenta'],
  [/^(user|username|user_?name|targetlogin|tousername)$/i, 'Usuário da sua conta na ferramenta'],
  [/password|pass$/i, 'Senha'],
  [/ultra_?vewer_?id|ultraviewer_?id|anydesk_?id/i, 'ID do UltraViewer/AnyDesk'],
  [/ultra_?vewer_?pass|ultraviewer_?pass/i, 'Senha do UltraViewer'],
  [/^imei1$/i, 'IMEI 1'], [/^imei2$/i, 'IMEI 2'], [/hardware_?id|cpuid/i, 'Hardware ID / CPU ID'],
  [/^mobile$/i, 'Celular (com DDD)'], [/^notes?$/i, 'Observações'], [/^lock_?code$/i, 'Código de bloqueio'],
];
export function labelFor(fieldname: string, description: string) {
  return fieldLabels.find(([re]) => re.test(fieldname))?.[1] ?? (clean(description) || fieldname.replace(/_/g, ' '));
}

/** Converte um serviço da API nos campos que o cliente preenche. Exportado para testes. */
export function mapProvider2Service(s: Record<string, unknown>, groupName: string): SyncItem | null {
  const type = String(s['SERVICETYPE'] ?? 'IMEI').toUpperCase();
  const title = clean(s['SERVICENAME']).slice(0, 120);
  const cost = Number(s['CREDIT']);
  if (!s['SERVICEID'] || title.length < 3 || !Number.isFinite(cost) || cost <= 0) return null;
  const fields: ProviderField[] = [];
  const custom = s['CUSTOM'] as { customname?: string; regex?: string } | undefined;
  if (type === 'IMEI') fields.push({ key: 'IMEI', label: clean(custom?.customname) || 'IMEI (15 dígitos)', required: true, ...(custom?.regex ? { pattern: custom.regex } : {}) });
  for (const cf of (s['Requires.Custom'] as Array<{ fieldname?: string; description?: string; required?: string }> | undefined) ?? []) {
    if (!cf.fieldname) continue;
    fields.push({ key: `custom:${cf.fieldname}`, label: labelFor(cf.fieldname, cf.description ?? ''), required: cf.required === 'on' });
  }
  const minQ = Number(s['MINQNT']) || null; const maxQ = Number(s['MAXQNT']) || null;
  const finalFields = fields.length ? fields : type === 'REMOTE' ? [] : inferFields(title, groupName, type);
  const slug = mainCategorySlug(title, groupName, type);
  return {
    provider_service_id: `p2:${s['SERVICEID']}`, title, description: clean(s['INFO']).slice(0, 1500),
    category: categorizeService(title, groupName, type), category_slug: slug, brand: detectBrand(title, groupName),
    subcategory: slug === 'servicos-imei' ? detectBrand(title, groupName) : detectTool(title, groupName),
    service_type: serviceType(title, groupName), region: detectRegion(title, groupName),
    group_name: groupName.slice(0, 120), delivery_time: clean(s['TIME']).slice(0, 80) || 'Consultar', cost_usd: cost,
    required_fields: finalFields, provider_type: type, min_qty: type === 'SERVER' ? minQ : null, max_qty: type === 'SERVER' ? maxQ : null,
  };
}

export async function fetchServiceList(): Promise<SyncItem[]> {
  const ok = await call('imeiservicelist');
  const list = (ok['LIST'] ?? {}) as Record<string, Record<string, unknown>>;
  const items: SyncItem[] = [];
  for (const group of Object.values(list)) {
    const groupName = clean(group['GROUPNAME']);
    const services = group['SERVICEID'] ? [group] : Object.values((group['SERVICES'] ?? {}) as Record<string, Record<string, unknown>>);
    for (const s of services) { const it = mapProvider2Service(s, groupName); if (it) items.push(it); }
  }
  if (!items.length) throw new Error('A Nova API não retornou serviços com preço válido; o catálogo existente foi preservado.');
  return items;
}

export async function submitProviderOrder(providerServiceId: string, fields: Record<string, string>) {
  const params: Record<string, string> = { ID: providerServiceId.replace(/^p2:/, '') };
  const custom: Record<string, string> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (k === 'IMEI') params['IMEI'] = v;
    else if (k === 'QNT') params['QNT'] = v;
    else if (k.startsWith('custom:')) custom[k.slice(7)] = v;
  }
  if (Object.keys(custom).length) params['CUSTOMFIELD'] = b64(JSON.stringify(custom));
  if (!params['IMEI'] && !params['QNT']) params['QNT'] = '1';
  const ok = await call('placeimeiorder', params);
  const list = (ok['LIST'] ?? ok) as Record<string, unknown>;
  const id = String(list['REFERENCEID'] ?? list['ID'] ?? '');
  if (!id) throw new Error('A Nova API não devolveu o número do pedido.');
  return { providerOrderId: id };
}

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

export async function getLiveService(providerServiceId: string): Promise<{ active: boolean; cost: number | null }> {
  const items = await fetchServiceList();
  const s = items.find(i => i.provider_service_id === providerServiceId);
  return { active: !!s, cost: s ? s.cost_usd : null };
}
