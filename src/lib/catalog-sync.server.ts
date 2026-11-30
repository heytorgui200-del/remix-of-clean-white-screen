/** Sincronização e tradução do catálogo. Só roda no servidor, depois que o chamador foi verificado. */
import { generateResponse } from '@lovable.dev/ai-gateway';
import type { ProviderId } from './providers';
import { driverFor } from './providers.server';

async function admin() {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  return supabaseAdmin;
}

export async function runSync(source: 'manual' | 'cron', provider: ProviderId = 'gsm_global') {
  const db = await admin();
  const recent = await db.from('sync_runs').select('id').eq('status', 'running').eq('provider', provider).gte('started_at', new Date(Date.now() - 10 * 60_000).toISOString()).limit(1);
  if (recent.data?.length) throw new Error('Já existe uma sincronização em andamento. Aguarde alguns minutos.');
  const run = await db.from('sync_runs').insert({ source, provider }).select('id').single();
  if (run.error) throw new Error('Não foi possível iniciar a sincronização.');
  try {
    const { fetchServiceList } = await driverFor(provider);
    const items = await fetchServiceList();
    const res = await db.rpc('admin_sync_services', { _items: items as never, _provider: provider });
    if (res.error) throw new Error(res.error.message);
    const counts = res.data as { created: number; updated: number; hidden: number };
    await db.from('sync_runs').update({ ...counts, status: 'ok', finished_at: new Date().toISOString() }).eq('id', run.data.id);
    return { runId: run.data.id, provider, total: items.length, ...counts };
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Falha';
    await db.from('sync_runs').update({ status: 'erro', error: msg.slice(0, 500), finished_at: new Date().toISOString() }).eq('id', run.data.id);
    throw e;
  }
}

const schema = {
  type: 'object', additionalProperties: false, required: ['items'],
  properties: { items: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'title', 'description'], properties: { id: { type: 'string' }, title: { type: 'string' }, description: { type: 'string' } } } } },
};

/** Traduz um lote de serviços ainda não traduzidos. Edições manuais (locked_fields) são preservadas. */
export async function translateBatch(limit = 60, runId?: string) {
  const db = await admin();
  const pending = await db.from('services').select('id, original_title, original_description, locked_fields')
    .is('translated_at', null).not('original_title', 'is', null).order('created_at').order('id').limit(limit);
  if (pending.error) throw new Error('Não foi possível ler os serviços pendentes.');
  const rows = pending.data;
  if (!rows.length) return { translated: 0, remaining: 0 };
  const input = rows.map(r => ({ id: r.id, title: r.original_title ?? '', description: (r.original_description ?? '').slice(0, 600) }));
  const resp = await generateResponse({
    model: 'openai/gpt-6-astra',
    instructions: 'Traduza para português do Brasil títulos de serviços de desbloqueio de celulares (loja GSM). O título deve dizer claramente o que o serviço faz, ex.: "Remoção FRP Samsung via TeamViewer". Mantenha em inglês termos técnicos e nomes: FRP, MDM, IMEI, KG, ECID, iCloud, Knox, nomes de ferramentas, marcas e modelos. Converta durações (3 Months → 3 meses). Remova emojis. Máximo 120 caracteres no título. Descrição vazia continua vazia. Devolva o mesmo id.',
    input: JSON.stringify(input),
    text: { format: { type: 'json_schema', name: 'traducoes', schema, strict: true } },
  });
  const text = (resp.output ?? []).flatMap(o => (o.type === 'message' ? o.content : [])).map(c => (c.type === 'output_text' ? c.text : '')).join('');
  const out = (JSON.parse(text) as { items: Array<{ id: string; title: string; description: string }> }).items;
  const byId = new Map(out.map(i => [i.id, i]));
  const now = new Date().toISOString();
  let translated = 0;
  await Promise.all(rows.map(async r => {
    const t = byId.get(r.id);
    const patch: { translated_at: string; title?: string; description?: string } = { translated_at: now };
    if (t && t.title.trim().length >= 3 && !r.locked_fields.includes('title')) patch.title = t.title.trim().slice(0, 120);
    if (t && !r.locked_fields.includes('description')) patch.description = t.description.trim().slice(0, 1500);
    if (t) translated++;
    await db.from('services').update(patch).eq('id', r.id);
  }));
  const left = await db.from('services').select('id', { count: 'exact', head: true }).is('translated_at', null).not('original_title', 'is', null);
  if (runId) { const cur = await db.from('sync_runs').select('translated').eq('id', runId).single(); await db.from('sync_runs').update({ translated: (cur.data?.translated ?? 0) + translated }).eq('id', runId); }
  return { translated, remaining: left.count ?? 0 };
}
