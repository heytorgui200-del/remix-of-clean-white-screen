import { useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ClipboardList, Boxes, SlidersHorizontal, Save, Pencil, ShieldCheck, Wallet, LayoutDashboard, Users, History, RefreshCw, Calculator, Send, Undo2, Ban, CheckCircle2, Languages, FolderTree } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { adminQuery, catalogQuery } from '@/lib/store.queries';
import { saveTopupBonus } from '@/lib/pix.functions';
import { parseBonusTiers } from '@/lib/wallet-rules';
import { updateServices, translateServices, saveCategory, updateOrderStatus, saveSettings, reviewTopup, syncGsmServices, recalcPrices, adjustBalance, setCustomerBlocked, refundOrder, resendOrder, refreshOrderStatus, setMarginForAll } from '@/lib/store.functions';
import { serviceTypes, regions } from '@/lib/gsm-mapping';
import { providerLabels } from '@/lib/providers';
import { ServiceThumb } from '@/components/store/service-thumb';
import { uploadServiceImage } from '@/lib/service-image-upload';
import { topupStatusLabels, money, pageHead, statusLabels, orderStatuses, type WalletTopup, type Order, type Service, type StoreSettings } from '@/lib/store';
import { supabase } from '@/integrations/supabase/client';

type Tab = 'resumo' | 'pedidos' | 'recargas' | 'clientes' | 'servicos' | 'categorias' | 'ajustes' | 'registro';
type AdminData = Extract<Awaited<ReturnType<typeof adminQuery.queryFn & {}>>, { allowed: true }>;
type Customer = AdminData['customers'][number];
type AuditRow = AdminData['audit'][number];
const tabs: { id: Tab; label: string; icon: typeof ClipboardList }[] = [
  { id: 'resumo', label: 'Resumo', icon: LayoutDashboard },
  { id: 'pedidos', label: 'Pedidos', icon: ClipboardList },
  { id: 'recargas', label: 'Recargas', icon: Wallet },
  { id: 'clientes', label: 'Clientes', icon: Users },
  { id: 'servicos', label: 'Serviços', icon: Boxes },
  { id: 'categorias', label: 'Categorias', icon: FolderTree },
  { id: 'ajustes', label: 'Configurações', icon: SlidersHorizontal },
  { id: 'registro', label: 'Registro', icon: History },
];

export const Route = createFileRoute('/_authenticated/admin')({
  head: () => pageHead('Painel administrativo', 'Sincronize serviços do GSM Global Server, ajuste preços, aprove recargas e acompanhe pedidos da QuebrouFRP.'),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(adminQuery), context.queryClient.ensureQueryData(catalogQuery)]),
  component: Admin,
});

function useRefresh() {
  const queryClient = useQueryClient();
  return async () => { await queryClient.invalidateQueries({ queryKey: ['admin'] }); await queryClient.invalidateQueries({ queryKey: ['catalog'] }); };
}
const errMsg = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

function Admin() {
  const { data } = useSuspenseQuery(adminQuery);
  const { data: { settings: publicSettings } } = useSuspenseQuery(catalogQuery);
  const [tab, setTab] = useState<Tab>('resumo');
  if (!data.allowed) return <div className="site-container page-section empty-state"><ShieldCheck /><h2>Acesso restrito</h2><p>Esta área é exclusiva do administrador da loja.</p></div>;
  const settings = data.settings ?? publicSettings;
  const pendingTopups = data.topups.filter(t => t.status === 'em_analise' || t.status === 'aguardando_pagamento').length;
  const pendingOrders = data.orders.filter(o => o.status === 'em_analise').length;
  return <>
    <div className="site-container page-section">
      <h1 className="text-2xl font-extrabold mb-1">Painel</h1>
      <p className="text-sm text-muted-foreground mb-6">Tudo da loja em um lugar.</p>
      <div className="admin-tabs">{tabs.map(item => <Button key={item.id} variant="tab" size="sm" data-active={tab === item.id} onClick={() => setTab(item.id)}><item.icon />{item.label}
        {item.id === 'recargas' && pendingTopups > 0 && <span className="tab-badge">{pendingTopups}</span>}
        {item.id === 'pedidos' && pendingOrders > 0 && <span className="tab-badge">{pendingOrders}</span>}</Button>)}</div>
      {tab === 'resumo' && <Overview data={data} settings={settings} onGo={setTab} />}
      {tab === 'pedidos' && <OrdersPanel orders={data.orders} customers={data.customers} />}
      {tab === 'recargas' && <TopupsPanel topups={data.topups} />}
      {tab === 'clientes' && <CustomersPanel customers={data.customers} />}
      {tab === 'servicos' && <ServicesPanel services={data.services} settings={settings} categories={data.categories} runs={data.syncRuns} />}
      {tab === 'categorias' && <CategoriesPanel categories={data.categories} services={data.services} />}
      {tab === 'ajustes' && <SettingsPanel settings={settings} gsm={data.gsm} p2={data.p2} runs={data.syncRuns} />}
      {tab === 'registro' && <AuditPanel audit={data.audit} />}
    </div>
  </>;
}

function Panel({ title, description, children, actions }: { title: string; description: string; children: ReactNode; actions?: ReactNode }) {
  return <div className="border-t pt-6"><div className="flex flex-wrap items-start justify-between gap-3 mb-5"><div><h2 className="text-lg font-bold mb-1">{title}</h2><p className="text-xs text-muted-foreground m-0">{description}</p></div>{actions}</div>{children}</div>;
}

function Overview({ data, settings, onGo }: { data: AdminData; settings: StoreSettings; onGo: (t: Tab) => void }) {
  const now = new Date();
  const paid = data.orders.filter(o => o.status === 'em_andamento' || o.status === 'concluido');
  const today = paid.filter(o => new Date(o.created_at).toDateString() === now.toDateString());
  const month = paid.filter(o => { const d = new Date(o.created_at); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); });
  const costOf = (o: Order) => { const s = data.services.find(x => x.id === o.service_id); return s?.cost_usd ? Math.round(Number(s.cost_usd) * Number(settings.usd_rate) * 100) : 0; };
  const profit = month.reduce((sum, o) => sum + o.price_cents - costOf(o), 0);
  const gsm = data.gsm;
  const cards: { label: string; value: string; hint?: string; go?: Tab; warn?: boolean }[] = [
    { label: 'Vendas hoje', value: money(today.reduce((s, o) => s + o.price_cents, 0)), hint: `${today.length} pedidos` },
    { label: 'Vendas no mês', value: money(month.reduce((s, o) => s + o.price_cents, 0)), hint: `${month.length} pedidos` },
    { label: 'Lucro estimado no mês', value: money(profit) },
    { label: 'Comprovantes de pedido', value: String(data.orders.filter(o => o.status === 'em_analise').length), go: 'pedidos' },
    { label: 'Recargas a aprovar', value: String(data.topups.filter(t => t.status === 'em_analise').length), go: 'recargas' },
    ...([['Saldo no GSM Global', gsm], ['Saldo na Nova API', data.p2]] as const).map(([label, b]) => ({ label, value: b && 'credit' in b ? `US$ ${b.credit.toFixed(2)}` : 'Indisponível', hint: b && 'credit' in b ? (b.credit < 5 ? 'Abaixo de US$ 5 — recarregue' : 'Conectado') : (b && 'error' in b ? b.error : ''), warn: !b || !('credit' in b) || b.credit < 5 })),
    (() => { const rate = Number(settings.usd_rate); const apis = [gsm, data.p2].reduce((sum, b) => sum + (b && 'credit' in b ? Math.round(b.credit * rate * 100) : 0), 0); const short = apis < data.walletTotalCents; return { label: 'Cobertura de saldo', value: `${money(apis)} / ${money(data.walletTotalCents)}`, hint: short ? `Faltam ${money(data.walletTotalCents - apis)} nas APIs — recarregue` : 'APIs cobrem o saldo dos clientes', warn: short }; })(),
    { label: 'Serviços na loja', value: String(data.services.filter(s => s.active).length), go: 'servicos', hint: settings.last_sync_at ? `Sincronizado ${new Date(settings.last_sync_at).toLocaleString('pt-BR')}` : 'Nunca sincronizado' },
    { label: 'Clientes', value: String(data.customers.length), go: 'clientes' },
  ];
  return <div className="border-t pt-6">
    {settings.demo_mode && <div className="info-note warning-note mb-5">Modo demonstração ligado: pedidos não são enviados à GSMServices. Desligue em Configurações quando colocar sua chave PIX real.</div>}
    <div className="stat-grid">{cards.map(c => <button type="button" key={c.label} className="stat-card" data-warn={c.warn} onClick={() => c.go && onGo(c.go)} disabled={!c.go}><span className="stat-label">{c.label}</span><strong className="stat-value">{c.value}</strong>{c.hint && <span className="stat-hint">{c.hint}</span>}</button>)}</div>
  </div>;
}

function OrdersPanel({ orders, customers }: { orders: Order[]; customers: Customer[] }) {
  const [filter, setFilter] = useState('todos');
  const [q, setQ] = useState('');
  const names = useMemo(() => new Map(customers.map(c => [c.id, c.display_name || c.email || ''])), [customers]);
  const term = q.trim().toLowerCase();
  const list = orders.filter(o => (filter === 'todos' || o.status === filter) && (!term || `${o.code} ${o.service_title} ${o.device_info} ${names.get(o.user_id) ?? ''}`.toLowerCase().includes(term)));
  return <Panel title={`Pedidos (${list.length})`} description="Pedidos pagos com saldo vão sozinhos para a GSMServices. PIX: confira o comprovante e mude para Em andamento.">
    <div className="flex flex-wrap gap-2 mb-4"><input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar código, cliente, serviço…" className="text-xs max-w-xs" />
      <select value={filter} onChange={e => setFilter(e.target.value)} className="text-xs w-auto" aria-label="Filtrar status"><option value="todos">Todos</option>{orderStatuses.map(s => <option key={s} value={s}>{statusLabels[s]}</option>)}</select></div>
    {!list.length ? <p className="text-sm text-muted-foreground">Nenhum pedido aqui.</p> : list.map(order => <OrderRow key={order.id} order={order} customer={names.get(order.user_id) ?? ''} />)}
  </Panel>;
}

function OrderRow({ order, customer }: { order: Order; customer: string }) {
  const [status, setStatus] = useState<(typeof orderStatuses)[number]>(order.status as (typeof orderStatuses)[number]);
  const [note, setNote] = useState(order.admin_note);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const change = useServerFn(updateOrderStatus);
  const refund = useServerFn(refundOrder);
  const resend = useServerFn(resendOrder);
  const check = useServerFn(refreshOrderStatus);
  const refresh = useRefresh();
  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true); setMessage('');
    try { await fn(); await refresh(); setMessage(ok); } catch (e) { setMessage(errMsg(e, 'Não foi possível.')); } finally { setBusy(false); }
  }
  async function openReceipt() {
    if (!order.receipt_path) return;
    const { data } = await supabase.storage.from('payment-receipts').createSignedUrl(order.receipt_path, 600);
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener');
  }
  function save(event: FormEvent<HTMLFormElement>) { event.preventDefault(); void run(() => change({ data: { id: order.id, status, admin_note: note } }), 'Pedido atualizado.'); }
  const closed = order.status === 'cancelado' || order.status === 'concluido';
  return <form onSubmit={save} className="border-b py-4 grid gap-2">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><div className="flex items-center gap-2 flex-wrap"><span className="order-code">{order.code}</span><span className={`order-status ${order.status}`}>{statusLabels[order.status] ?? order.status}</span><span className="category-label">{order.payment_method === 'carteira' ? 'Saldo' : 'PIX'}</span>{order.refunded && <span className="category-label">Estornado</span>}{order.provider_status && <span className="category-label">GSM: {order.provider_status}</span>}</div>
        <h3 className="text-sm font-semibold mt-1 mb-0">{order.service_title} · {money(order.price_cents)}</h3>
        <p className="text-[11px] text-muted-foreground m-0">{customer} · {order.device_info} · {new Date(order.created_at).toLocaleString('pt-BR')}</p>
        {order.provider_result && <p className="text-[11px] m-0 mt-1 break-all"><strong>Resposta:</strong> {order.provider_result}</p>}</div>
      <div className="flex items-center gap-2 flex-wrap">
        {order.receipt_path && <Button type="button" size="sm" variant="outline" onClick={() => void openReceipt()}>Comprovante</Button>}
        <select aria-label={`Status do pedido ${order.code}`} value={status} onChange={e => setStatus(e.target.value as (typeof orderStatuses)[number])} className="text-xs w-auto">{orderStatuses.map(v => <option key={v} value={v}>{statusLabels[v] ?? v}</option>)}</select>
        <Button type="submit" size="sm" disabled={busy}><Save />Salvar</Button>
      </div>
    </div>
    <input value={note} onChange={e => setNote(e.target.value)} maxLength={1500} placeholder="Mensagem ao cliente (opcional)" className="text-xs" />
    <div className="flex gap-2 flex-wrap">
      {order.provider_order_id && order.status === 'em_andamento' && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void run(() => check({ data: { id: order.id } }), 'Status consultado.')}><RefreshCw />Consultar GSM</Button>}
      {!order.provider_order_id && order.status === 'em_andamento' && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void run(() => resend({ data: { id: order.id } }), 'Envio solicitado.')}><Send />Enviar à GSM</Button>}
      {!closed && <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => { if (confirm(order.payment_method === 'carteira' ? 'Cancelar e devolver o saldo ao cliente?' : 'Cancelar este pedido? (PIX: devolva o valor manualmente)')) void run(() => refund({ data: { id: order.id, reason: note } }), 'Pedido cancelado.'); }}><Undo2 />Cancelar{order.payment_method === 'carteira' ? ' e estornar' : ''}</Button>}
    </div>
    {message && <p className="text-[11px] text-primary m-0">{message}</p>}
  </form>;
}

function CustomersPanel({ customers }: { customers: Customer[] }) {
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const list = customers.filter(c => !term || `${c.display_name} ${c.email}`.toLowerCase().includes(term));
  return <Panel title={`Clientes (${list.length})`} description="Saldo, ajuste manual e bloqueio de contas.">
    <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar nome ou e-mail…" className="text-xs max-w-xs mb-4" />
    {!list.length ? <p className="text-sm text-muted-foreground">Nenhum cliente.</p> : list.map(c => <CustomerRow key={c.id} customer={c} />)}
  </Panel>;
}

function CustomerRow({ customer }: { customer: Customer }) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const adjust = useServerFn(adjustBalance);
  const block = useServerFn(setCustomerBlocked);
  const refresh = useRefresh();
  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true); setMessage('');
    try { await fn(); await refresh(); setMessage(ok); } catch (e) { setMessage(errMsg(e, 'Não foi possível.')); } finally { setBusy(false); }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const cents = Math.round(Number(amount.replace(',', '.')) * 100);
    if (!cents) { setMessage('Informe um valor (use - para tirar).'); return; }
    void run(() => adjust({ data: { userId: customer.id, amountCents: cents, reason } }), 'Saldo ajustado.').then(() => { setAmount(''); setReason(''); });
  }
  return <form onSubmit={submit} className="border-b py-4 grid gap-2">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0"><h3 className="text-sm font-semibold m-0">{customer.display_name || 'Sem nome'} {customer.blocked && <span className="order-status cancelado">Bloqueado</span>}</h3><p className="text-[11px] text-muted-foreground m-0">{customer.email} · {customer.orders_count} pedidos · desde {new Date(customer.created_at).toLocaleDateString('pt-BR')}</p></div>
      <strong className="text-sm">{money(customer.balance_cents)}</strong>
    </div>
    <div className="flex flex-wrap gap-2">
      <input value={amount} onChange={e => setAmount(e.target.value)} placeholder="Valor R$ (ex.: 10 ou -5)" className="text-xs max-w-[160px]" inputMode="decimal" />
      <input value={reason} onChange={e => setReason(e.target.value)} placeholder="Motivo" required minLength={3} maxLength={200} className="text-xs max-w-xs" />
      <Button type="submit" size="sm" disabled={busy}><Wallet />Ajustar saldo</Button>
      <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => void run(() => block({ data: { userId: customer.id, blocked: !customer.blocked } }), customer.blocked ? 'Cliente desbloqueado.' : 'Cliente bloqueado.')}>{customer.blocked ? <><CheckCircle2 />Desbloquear</> : <><Ban />Bloquear</>}</Button>
    </div>
    {message && <p className="text-[11px] text-primary m-0">{message}</p>}
  </form>;
}

type Category = AdminData['categories'][number];
type SyncRun = AdminData['syncRuns'][number];
type Field = { key: string; label: string; required: boolean; pattern?: string };
const fieldPresets: Record<string, Field> = {
  imei: { key: 'IMEI', label: 'IMEI (15 dígitos — disque *#06#)', required: true, pattern: '^\\d{15}$' },
  serie: { key: 'IMEI', label: 'IMEI ou número de série', required: true },
  ecid: { key: 'IMEI', label: 'ECID do aparelho', required: true },
  conta: { key: 'IMEI', label: 'Usuário ou e-mail da sua conta na ferramenta', required: true },
};
type ServicePatch = { image_url?: string | null; title?: string; description?: string; category_id?: string; active?: boolean; featured?: boolean; margin_pct?: number | null; manual_price_cents?: number | null; required_fields?: Field[]; is_new?: boolean; service_type?: string; region?: string; subcategory?: string };

function useUpdate() {
  const update = useServerFn(updateServices);
  const refresh = useRefresh();
  return async (ids: string[], patch: ServicePatch) => { await update({ data: { ids, patch } }); await refresh(); };
}

function SyncBar({ settings, runs }: { settings: StoreSettings; runs: SyncRun[] }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [translating, setTranslating] = useState(false);
  const sync = useServerFn(syncGsmServices);
  const translate = useServerFn(translateServices);
  const recalc = useServerFn(recalcPrices);
  const refresh = useRefresh();
  const stopRef = useRef(false);
  async function doSync(provider: 'gsm_global' | 'provider_2' | 'all') {
    setBusy(true); setMessage('');
    try {
      const { results } = await sync({ data: { provider } }); await refresh();
      setMessage(results.map(r => `${providerLabels[r.provider]}: ${'error' in r ? `erro — ${r.error}` : `${r.total} lidos, ${r.created} novos (inativos, para revisar), ${r.updated} alterados, ${r.hidden} ocultos`}`).join(' | '));
    }
    catch (e) { setMessage(errMsg(e, 'Falha ao sincronizar.')); } finally { setBusy(false); }
  }
  async function doTranslate() {
    setTranslating(true); stopRef.current = false; let total = 0;
    try {
      for (;;) { const r = await translate(); total += r.translated; setMessage(`Traduzidos ${total}. Faltam ${r.remaining}.`); if (!r.remaining || !r.translated || stopRef.current) break; }
      await refresh();
    } catch (e) { setMessage(errMsg(e, 'Falha ao traduzir.')); } finally { setTranslating(false); }
  }
  async function doRecalc() {
    if (!confirm('Recalcular todos os preços com as margens atuais?')) return;
    setBusy(true);
    try { const r = await recalc(); await refresh(); setMessage(`${r.updated} preços recalculados.`); }
    catch (e) { setMessage(errMsg(e, 'Falha ao recalcular.')); } finally { setBusy(false); }
  }
  const last = runs[0];
  return <div className="mb-4">
    <div className="flex gap-2 flex-wrap">
      <Button size="sm" disabled={busy} onClick={() => void doSync('all')}><RefreshCw className={busy ? 'animate-spin' : ''} />Sincronizar ambas</Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={() => void doSync('gsm_global')}>Sincronizar GSM Global</Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={() => void doSync('provider_2')}>Sincronizar Nova API</Button>
      {translating ? <Button size="sm" variant="outline" onClick={() => { stopRef.current = true; }}><Languages />Parar tradução</Button>
        : <Button size="sm" variant="outline" disabled={busy} onClick={() => void doTranslate()}><Languages />Traduzir pendentes</Button>}
      <Button size="sm" variant="outline" disabled={busy} onClick={() => void doRecalc()}><Calculator />Recalcular preços</Button>
    </div>
    <p className="text-[11px] text-muted-foreground mt-2">Sincronização automática a cada 6 horas. {settings.last_sync_at ? `Última: ${new Date(settings.last_sync_at).toLocaleString('pt-BR')}.` : ''}
      {last ? ` Último registro (${providerLabels[last.provider] ?? last.provider}, ${last.source === 'cron' ? 'automático' : 'manual'}): ${last.status === 'erro' ? `erro — ${last.error}` : `${last.created} novos, ${last.updated} alterados, ${last.hidden} removidos, ${last.translated} traduzidos`}.` : ''}</p>
    {message && <p className="info-note mt-2 text-xs">{message}</p>}
  </div>;
}

function ServicesPanel({ services, settings, categories, runs }: { services: Service[]; settings: StoreSettings; categories: Category[]; runs: SyncRun[] }) {
  const [editing, setEditing] = useState<Service | null>(null);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [prov, setProv] = useState<'' | 'gsm_global' | 'provider_2'>('');
  const [status, setStatus] = useState<'todos' | 'ativos' | 'inativos' | 'novos' | 'sem-traducao'>('todos');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(100);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const update = useUpdate();
  const term = q.trim().toLowerCase();
  const list = useMemo(() => services.filter(s =>
    (!prov || s.provider === prov) && (!cat || s.category_id === cat) &&
    (status === 'todos' || (status === 'ativos' && s.active) || (status === 'inativos' && !s.active) || (status === 'novos' && s.is_new) || (status === 'sem-traducao' && !s.translated_at)) &&
    (!term || `${s.title} ${s.original_title ?? ''} ${s.subcategory} ${s.region} ${s.group_name} ${s.brand} ${s.provider_service_id ?? ''}`.toLowerCase().includes(term))), [services, prov, cat, status, term]);
  const shown = list.slice(0, limit);
  const ids = [...selected];
  async function run(fn: () => Promise<unknown>, ok: string) {
    setBusy(true); setMessage('');
    try { await fn(); setMessage(ok); } catch (e) { setMessage(errMsg(e, 'Não foi possível salvar.')); } finally { setBusy(false); }
  }
  const toggle = (id: string) => setSelected(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const newCount = services.filter(s => s.is_new).length;
  return <Panel title={`Serviços (${services.filter(s => s.active).length} na loja de ${services.length})`} description={`Preço = custo × R$ ${Number(settings.usd_rate).toFixed(2)} × (1 + margem). Margem do serviço vence a da categoria, que vence a global (${Number(settings.default_margin_pct)}%).${newCount ? ` ${newCount} novos aguardando revisão.` : ''}`}>
    <SyncBar settings={settings} runs={runs} />
    <MarginAll current={Number(settings.default_margin_pct)} />
    {editing && <ServiceForm service={editing} onDone={() => setEditing(null)} />}
    <div className="flex gap-2 flex-wrap items-center mt-3" role="tablist" aria-label="Fornecedor">
      {([['', 'Todos os serviços'], ['gsm_global', 'GSM Global'], ['provider_2', 'Nova API']] as const).map(([k, label]) => <Button key={k} size="sm" role="tab" aria-selected={prov === k} variant={prov === k ? 'default' : 'outline'} onClick={() => setProv(k)}>{label} ({k ? services.filter(s => s.provider === k).length : services.length})</Button>)}
    </div>
    <div className="admin-filters flex gap-2 flex-wrap items-center my-3">
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar serviço…" className="text-xs max-w-xs" />
      <select aria-label="Filtrar por categoria" value={cat} onChange={e => setCat(e.target.value)} className="text-xs w-auto"><option value="">Todas as categorias</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <select aria-label="Filtrar por status" value={status} onChange={e => setStatus(e.target.value as typeof status)} className="text-xs w-auto"><option value="todos">Todos</option><option value="ativos">Ativos</option><option value="inativos">Inativos</option><option value="novos">Novos</option><option value="sem-traducao">Sem tradução</option></select>
      <span className="text-xs text-muted-foreground">{list.length} resultados</span>{list.length > 0 && <Button size="sm" variant="ghost" onClick={() => setSelected(new Set(list.map(s => s.id)))}>Selecionar os {list.length}</Button>}
    </div>
    {ids.length > 0 && <div className="admin-bulk flex gap-2 flex-wrap items-center info-note mb-3 text-xs">
      <strong>{ids.length} selecionados</strong>
      <Button size="sm" disabled={busy} onClick={() => void run(() => update(ids, { active: true }), 'Ativados.')}>Ativar</Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => update(ids, { active: false }), 'Desativados.')}>Desativar</Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => update(ids, { is_new: false }), 'Marcados como revisados.')}>Marcar revisado</Button>
      <select aria-label="Mover para categoria" className="text-xs w-auto" value="" onChange={e => { const v = e.target.value; if (v) void run(() => update(ids, { category_id: v }), 'Categoria alterada.'); }}><option value="">Mover para…</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <select aria-label="Definir região" className="text-xs w-auto" value="" onChange={e => { const v = e.target.value; if (v) void run(() => update(ids, { region: v }), 'Região alterada.'); }}><option value="">Região…</option>{regions.map(r => <option key={r} value={r}>{r}</option>)}</select>
      <label className="text-xs font-semibold cursor-pointer underline" htmlFor="bulk_image">Imagem do combo</label><input id="bulk_image" type="file" accept="image/*" className="sr-only" disabled={busy} onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void run(async () => { const url = await uploadServiceImage(f); await update(ids, { image_url: url }); }, `Imagem aplicada em ${ids.length} serviços.`); }} />
      <Button size="sm" variant="outline" disabled={busy} onClick={() => { const url = prompt('Link https da imagem para todos os selecionados:')?.trim(); if (url) void run(() => update(ids, { image_url: url }), `Imagem aplicada em ${ids.length} serviços.`); }}>Imagem por link</Button>
      <Button size="sm" variant="outline" disabled={busy} onClick={() => void run(() => update(ids, { image_url: null }), 'Voltou ao logo automático.')}>Logo automático</Button>
      <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Limpar</Button>
    </div>}
    {message && <p className="info-note mb-3 text-xs">{message}</p>}
    <div className="overflow-x-auto"><table className="admin-table admin-services w-full text-xs">
      <thead><tr><th><input type="checkbox" aria-label="Selecionar todos os exibidos" checked={shown.length > 0 && shown.every(s => selected.has(s.id))} onChange={e => setSelected(e.target.checked ? new Set([...selected, ...shown.map(s => s.id)]) : new Set())} /></th><th className="text-left">Título</th><th className="text-left">Categoria / subcategoria</th><th>Tipo</th><th>Região</th><th>Margem %</th><th>Custo</th><th>Preço</th><th>Ativo</th><th></th></tr></thead>
      <tbody>{shown.map(s => <tr key={s.id} data-inactive={!s.active}>
        <td><input type="checkbox" aria-label={`Selecionar ${s.title}`} checked={selected.has(s.id)} onChange={() => toggle(s.id)} /></td>
        <td className="min-w-[260px]"><span className="admin-thumb" aria-hidden><ServiceThumb service={s} /></span><input key={s.title} defaultValue={s.title} aria-label="Título" className="text-xs w-full" onBlur={e => { const v = e.target.value.trim(); if (v !== s.title && v.length >= 3) void run(() => update([s.id], { title: v }), 'Título salvo.'); }} />
          <span className="block text-[10px] text-muted-foreground truncate max-w-[360px]" title={s.original_title ?? ''}>{s.is_new && <b className="text-primary">NOVO · </b>}{providerLabels[s.provider] ?? s.provider} · {s.provider_type === 'SERVER' ? 'Servidor' : s.provider_type === 'REMOTE' ? 'Remoto' : 'IMEI'} · {s.original_title}</span></td>
        <td><select aria-label="Categoria" className="text-xs w-auto" value={s.category_id ?? ''} onChange={e => void run(() => update([s.id], { category_id: e.target.value }), 'Categoria salva.')}>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <input key={s.subcategory} defaultValue={s.subcategory} aria-label="Subcategoria" placeholder="Ferramenta ou marca" className="text-xs w-full mt-1" onBlur={e => { const v = e.target.value.trim(); if (v !== s.subcategory) void run(() => update([s.id], { subcategory: v }), 'Subcategoria salva.'); }} /></td>
        <td><select aria-label="Tipo" className="text-xs w-auto" value={s.service_type} onChange={e => void run(() => update([s.id], { service_type: e.target.value }), 'Tipo salvo.')}>{Object.entries(serviceTypes).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td>
        <td><select aria-label="Região" className="text-xs w-auto" value={s.region} onChange={e => void run(() => update([s.id], { region: e.target.value }), 'Região salva.')}>{regions.map(r => <option key={r} value={r}>{r}</option>)}</select></td>
        <td><input key={String(s.margin_pct)} type="number" step="0.5" aria-label="Margem" placeholder="padrão" className="text-xs w-20" defaultValue={s.margin_pct ?? ''} onBlur={e => { const raw = e.target.value.trim(); const v = raw === '' ? null : Number(raw); if (v !== (s.margin_pct === null ? null : Number(s.margin_pct))) void run(() => update([s.id], { margin_pct: v }), 'Margem salva.'); }} /></td>
        <td className="text-center whitespace-nowrap">{s.cost_usd !== null ? `US$ ${Number(s.cost_usd).toFixed(2)}` : '—'}</td>
        <td className="text-center font-bold whitespace-nowrap">{money(s.price_cents)}{s.manual_price_cents !== null && <span className="block text-[10px] font-normal">manual</span>}</td>
        <td className="text-center"><input type="checkbox" aria-label="Ativo" checked={s.active} onChange={e => void run(() => update([s.id], { active: e.target.checked }), e.target.checked ? 'Ativado.' : 'Desativado.')} /></td>
        <td><Button variant="ghost" size="icon" title={`Editar ${s.title}`} onClick={() => setEditing(s)}><Pencil /></Button></td>
      </tr>)}</tbody>
    </table></div>
    {list.length > limit && <div className="mt-3"><Button size="sm" variant="outline" onClick={() => setLimit(limit + 200)}>Mostrar mais ({list.length - limit})</Button></div>}
  </Panel>;
}

function ServiceForm({ service, onDone }: { service: Service; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const initial = Array.isArray(service.required_fields) ? (service.required_fields as unknown as Field[]) : [];
  const [fields, setFields] = useState<Field[]>(initial);
  const [imageUrl, setImageUrl] = useState(service.image_url ?? '');
  const [uploading, setUploading] = useState(false);
  const update = useUpdate();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage('');
    const form = new FormData(event.currentTarget);
    const priceRaw = String(form.get('manual_price') ?? '').trim().replace(',', '.');
    const description = String(form.get('description') ?? '').trim();
    const image = imageUrl.trim();
    try {
      await update([service.id], {
        ...(image !== (service.image_url ?? '') ? { image_url: image || null } : {}),
        ...(description !== service.description ? { description } : {}),
        manual_price_cents: priceRaw === '' ? null : Math.round(Number(priceRaw) * 100),
        ...(JSON.stringify(fields) !== JSON.stringify(initial) ? { required_fields: fields.filter(f => f.key && f.label) } : {}),
      });
      onDone();
    } catch (e) { setMessage(errMsg(e, 'Não foi possível salvar o serviço.')); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="form-stack bg-card border p-5 rounded-lg mb-4">
    <div className="eyebrow">Editando: {service.title}</div>
    <p className="text-[11px] text-muted-foreground m-0">Original: {service.original_title}{service.locked_fields.length ? ` · protegido da sincronização: ${service.locked_fields.join(', ')}` : ''}</p>
    <div className="form-field"><label htmlFor="image_url">Imagem (link https) <span className="text-muted-foreground font-normal">vazio = logo automático</span></label><div className="flex gap-2 items-center"><span className="admin-thumb" aria-hidden><ServiceThumb service={service} /></span><input id="image_url" name="image_url" type="url" maxLength={2000} placeholder="https://…/imagem.png" value={imageUrl} onChange={e => setImageUrl(e.target.value)} /></div>
      <div className="flex gap-2 items-center mt-2"><label className="text-xs font-semibold cursor-pointer underline" htmlFor="image_file">{uploading ? 'Enviando…' : 'Enviar imagem do aparelho'}</label><input id="image_file" type="file" accept="image/*" className="sr-only" disabled={uploading} onChange={e => { const f = e.target.files?.[0]; if (!f) return; setUploading(true); setMessage(''); uploadServiceImage(f).then(setImageUrl).catch(err => setMessage(errMsg(err, 'Falha no envio.'))).finally(() => setUploading(false)); }} />{imageUrl && <Button type="button" size="sm" variant="ghost" onClick={() => setImageUrl('')}>Voltar ao logo automático</Button>}</div></div>
    <div className="form-field"><label htmlFor="description">Descrição (PT-BR)</label><textarea id="description" name="description" rows={3} maxLength={1500} defaultValue={service.description} /></div>
    <div className="form-field"><label htmlFor="manual_price">Preço manual (R$) <span className="text-muted-foreground font-normal">vazio = calculado pela margem</span></label><input id="manual_price" name="manual_price" type="number" min="1" step="0.01" defaultValue={service.manual_price_cents !== null ? service.manual_price_cents / 100 : ''} /></div>
    <div className="form-field"><label>Campos que o cliente preenche</label>
      <select aria-label="O que o cliente informa" className="text-xs mb-2" value="" onChange={e => { const p = fieldPresets[e.target.value]; if (p) setFields([p]); }}>
        <option value="">O que o cliente informa… (substitui os campos)</option>
        {Object.entries(fieldPresets).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
      </select>
      {fields.map((f, i) => <div key={i} className="flex gap-2 items-center mb-1">
        <input aria-label="Chave" className="text-xs w-32" value={f.key} placeholder="IMEI ou custom:nome" onChange={e => setFields(fields.map((x, j) => j === i ? { ...x, key: e.target.value } : x))} />
        <input aria-label="Rótulo" className="text-xs flex-1" value={f.label} placeholder="Texto mostrado ao cliente" onChange={e => setFields(fields.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} />
        <label className="checkbox-label text-xs"><input type="checkbox" checked={f.required} onChange={e => setFields(fields.map((x, j) => j === i ? { ...x, required: e.target.checked } : x))} />Obrigatório</label>
        <Button type="button" size="sm" variant="ghost" onClick={() => setFields(fields.filter((_, j) => j !== i))}>Remover</Button>
      </div>)}
      <Button type="button" size="sm" variant="outline" disabled={fields.length >= 10} onClick={() => setFields([...fields, { key: '', label: '', required: true }])}>Adicionar campo</Button>
    </div>
    {message && <p className="text-[11px] text-destructive m-0">{message}</p>}
    <div className="flex gap-2"><Button type="submit" disabled={busy}><Save />{busy ? 'Salvando…' : 'Salvar'}</Button><Button type="button" variant="outline" onClick={onDone}>Cancelar</Button></div>
  </form>;
}

function CategoriesPanel({ categories, services }: { categories: Category[]; services: Service[] }) {
  const [editing, setEditing] = useState<Partial<Category> | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const store = useServerFn(saveCategory);
  const refresh = useRefresh();
  const counts = useMemo(() => { const m = new Map<string, number>(); services.forEach(s => s.category_id && m.set(s.category_id, (m.get(s.category_id) ?? 0) + 1)); return m; }, [services]);
  async function save(c: Partial<Category>) {
    setBusy(true); setMessage('');
    try {
      await store({ data: { ...(c.id ? { id: c.id } : {}), name: c.name ?? '', slug: c.slug ?? '', sort_order: Number(c.sort_order ?? 100), icon: c.icon ?? '', parent_id: c.parent_id || null, margin_pct: c.margin_pct === null || c.margin_pct === undefined || String(c.margin_pct) === '' ? null : Number(c.margin_pct) } });
      await refresh(); setEditing(null); setMessage('Categoria salva.');
    } catch (e) { setMessage(errMsg(e, 'Não foi possível salvar.')); } finally { setBusy(false); }
  }
  const sorted = [...categories].sort((a, b) => a.sort_order - b.sort_order);
  function move(c: Category, dir: -1 | 1) {
    const i = sorted.findIndex(x => x.id === c.id); const other = sorted[i + dir]; if (!other) return;
    void (async () => { await save({ ...c, sort_order: other.sort_order }); await save({ ...other, sort_order: c.sort_order === other.sort_order ? c.sort_order + dir * -1 : c.sort_order }); })();
  }
  return <Panel title="Categorias" description="Organize a loja. A margem da categoria vale para os serviços sem margem própria." actions={<Button size="sm" onClick={() => setEditing({ name: '', slug: '', sort_order: (sorted.at(-1)?.sort_order ?? 0) + 10, icon: '', parent_id: null, margin_pct: null })}>Nova categoria</Button>}>
    {message && <p className="info-note mb-3 text-xs">{message}</p>}
    {editing && <form className="form-stack bg-card border p-5 rounded-lg mb-4" onSubmit={e => { e.preventDefault(); void save(editing); }}>
      <div className="two-fields">
        <div className="form-field"><label htmlFor="cat-name">Nome</label><input id="cat-name" required minLength={2} maxLength={60} value={editing.name ?? ''} onChange={e => setEditing({ ...editing, name: e.target.value, ...(editing.id ? {} : { slug: e.target.value.normalize('NFD').replace(/[^\w\s-]/g, '').trim().toLowerCase().replace(/\s+/g, '-').slice(0, 40) }) })} /></div>
        <div className="form-field"><label htmlFor="cat-slug">Identificador</label><input id="cat-slug" required pattern="[a-z0-9-]{2,40}" value={editing.slug ?? ''} onChange={e => setEditing({ ...editing, slug: e.target.value })} /></div>
      </div>
      <div className="two-fields">
        <div className="form-field"><label htmlFor="cat-parent">Categoria pai</label><select id="cat-parent" value={editing.parent_id ?? ''} onChange={e => setEditing({ ...editing, parent_id: e.target.value || null })}><option value="">Nenhuma</option>{categories.filter(c => c.id !== editing.id).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
        <div className="form-field"><label htmlFor="cat-margin">Margem (%) <span className="text-muted-foreground font-normal">vazio = global</span></label><input id="cat-margin" type="number" step="0.5" value={editing.margin_pct ?? ''} onChange={e => setEditing({ ...editing, margin_pct: e.target.value === '' ? null : Number(e.target.value) })} /></div>
      </div>
      <div className="two-fields">
        <div className="form-field"><label htmlFor="cat-order">Ordem</label><input id="cat-order" type="number" min="0" value={editing.sort_order ?? 100} onChange={e => setEditing({ ...editing, sort_order: Number(e.target.value) })} /></div>
        <div className="form-field"><label htmlFor="cat-icon">Ícone (nome)</label><input id="cat-icon" maxLength={30} value={editing.icon ?? ''} onChange={e => setEditing({ ...editing, icon: e.target.value })} /></div>
      </div>
      <div className="flex gap-2"><Button type="submit" disabled={busy}><Save />Salvar</Button><Button type="button" variant="outline" onClick={() => setEditing(null)}>Cancelar</Button></div>
    </form>}
    <div>{sorted.map((c, i) => <div key={c.id} className="admin-row">
      <div className="min-w-0"><h3>{c.parent_id ? '↳ ' : ''}{c.name}</h3><p>{counts.get(c.id) ?? 0} serviços{c.margin_pct !== null ? ` · margem ${Number(c.margin_pct)}%` : ''}</p></div>
      <div className="flex gap-1"><Button size="sm" variant="ghost" disabled={busy || i === 0} onClick={() => move(c, -1)} aria-label="Subir">↑</Button><Button size="sm" variant="ghost" disabled={busy || i === sorted.length - 1} onClick={() => move(c, 1)} aria-label="Descer">↓</Button>
      <Button variant="ghost" size="icon" title={`Editar ${c.name}`} onClick={() => setEditing(c)}><Pencil /></Button></div>
    </div>)}</div>
  </Panel>;
}

function SettingsPanel({ settings, gsm, p2, runs }: { settings: StoreSettings; gsm: AdminData['gsm']; p2: AdminData['p2']; runs: SyncRun[] }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const store = useServerFn(saveSettings);
  const refresh = useRefresh();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage('');
    const form = new FormData(event.currentTarget);
    try {
      await store({ data: {
        pix_key: String(form.get('pix_key') ?? ''), pix_recipient: String(form.get('pix_recipient') ?? ''),
        whatsapp: String(form.get('whatsapp') ?? '').replace(/\D/g, ''), telegram: String(form.get('telegram') ?? ''),
        demo_mode: form.get('demo_mode') === 'on',
        usd_rate: Number(String(form.get('usd_rate')).replace(',', '.')), default_margin_pct: Number(String(form.get('default_margin_pct')).replace(',', '.')),
        rounding: String(form.get('rounding') ?? 'none') as 'none' | '90' | 'inteiro',
      } });
      await refresh();
      setMessage('Salvo. Os preços foram recalculados.');
    } catch (e) { setMessage(errMsg(e, 'Não foi possível salvar.')); }
    finally { setBusy(false); }
  }
  return <Panel title="Configurações" description="Preços, PIX e canais de atendimento.">
    <p className="info-note mb-4 text-xs">{([['GSM Global', gsm], ['Nova API', p2]] as const).map(([n, b]) => `${n}: ${b && 'credit' in b ? `${b.currency} ${b.credit.toFixed(2)}` : b && 'error' in b ? `indisponível (${b.error})` : '—'}`).join(' · ')}</p>
    <SyncBar settings={settings} runs={runs} />
    <BonusForm raw={settings.topup_bonus} />
    <form onSubmit={submit} className="form-stack settings-form">
      <div className="two-fields">
        <div className="form-field"><label htmlFor="usd_rate">Cotação do dólar (R$)</label><input id="usd_rate" name="usd_rate" type="number" step="0.01" min="0.5" max="50" required defaultValue={Number(settings.usd_rate)} /></div>
        <div className="form-field"><label htmlFor="default_margin_pct">Margem de lucro padrão (%)</label><input id="default_margin_pct" name="default_margin_pct" type="number" step="0.5" min="0" max="1000" required defaultValue={Number(settings.default_margin_pct)} /></div>
      </div>
      <div className="form-field"><label htmlFor="rounding">Arredondamento do preço</label><select id="rounding" name="rounding" defaultValue={settings.rounding}><option value="none">Sem arredondamento</option><option value="90">Terminar em ,90</option><option value="inteiro">Real inteiro acima</option></select></div>
      <div className="form-field"><label htmlFor="pix_key">Chave PIX</label><input id="pix_key" name="pix_key" required maxLength={200} defaultValue={settings.pix_key} /></div>
      <div className="form-field"><label htmlFor="pix_recipient">Nome do favorecido</label><input id="pix_recipient" name="pix_recipient" required maxLength={150} defaultValue={settings.pix_recipient} /></div>
      <div className="two-fields">
        <div className="form-field"><label htmlFor="whatsapp">WhatsApp <span className="text-muted-foreground font-normal">(só números)</span></label><input id="whatsapp" name="whatsapp" inputMode="numeric" maxLength={15} defaultValue={settings.whatsapp} placeholder="11999999999" /></div>
        <div className="form-field"><label htmlFor="telegram">Telegram</label><input id="telegram" name="telegram" maxLength={50} defaultValue={settings.telegram} placeholder="@quebroufrp" /></div>
      </div>
      <label className="checkbox-label"><input type="checkbox" name="demo_mode" defaultChecked={settings.demo_mode} /><span>Modo demonstração: avisa que os valores são de teste e não envia pedidos à GSMServices. Desligue depois de colocar a chave PIX real.</span></label>
      {message && <p className="text-[11px] text-primary m-0">{message}</p>}
      <Button type="submit" disabled={busy}><Save />{busy ? 'Salvando…' : 'Salvar'}</Button>
    </form>
  </Panel>;
}

function BonusForm({ raw }: { raw: unknown }) {
  const tiers = parseBonusTiers(raw);
  const save = useServerFn(saveTopupBonus);
  const refresh = useRefresh();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const row = (i: number) => tiers[i] ?? { min_cents: 0, pct: 0 };
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setMsg('');
    const f = new FormData(e.currentTarget);
    const next = [0, 1, 2].map(i => ({ min_cents: Math.round(Number(String(f.get(`min${i}`) || 0).replace(',', '.')) * 100), pct: Number(String(f.get(`pct${i}`) || 0).replace(',', '.')) })).filter(t => t.min_cents > 0 && t.pct > 0);
    try { await save({ data: { tiers: next } }); await refresh(); setMsg('Bônus salvo.'); } catch (err) { setMsg(errMsg(err, 'Não foi possível salvar.')); } finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="form-stack settings-form mb-5">
    <h3 className="text-sm font-bold m-0">Bônus por recarga PIX</h3>
    <p className="text-xs text-muted-foreground m-0">Deixe em branco para não dar bônus naquela faixa. Vale a maior faixa atingida.</p>
    {[0, 1, 2].map(i => <div className="two-fields" key={i}><div className="form-field"><label htmlFor={`min${i}`}>A partir de (R$)</label><input id={`min${i}`} name={`min${i}`} type="number" step="1" min="0" defaultValue={row(i).min_cents ? row(i).min_cents / 100 : ''} /></div><div className="form-field"><label htmlFor={`pct${i}`}>Bônus (%)</label><input id={`pct${i}`} name={`pct${i}`} type="number" step="0.5" min="0" max="50" defaultValue={row(i).pct || ''} /></div></div>)}
    {msg && <p className="text-[11px] text-primary m-0">{msg}</p>}
    <Button type="submit" variant="outline" disabled={busy}><Save />{busy ? 'Salvando…' : 'Salvar bônus'}</Button>
  </form>;
}

const auditLabels: Record<string, string> = { salvar_bonus_recarga: 'Mudou bônus de recarga', sincronizar_servicos: 'Sincronizou serviços', recalcular_precos: 'Recalculou preços', ajustar_saldo: 'Ajustou saldo', bloquear_cliente: 'Bloqueou cliente', desbloquear_cliente: 'Desbloqueou cliente', estornar_pedido: 'Cancelou/estornou pedido', salvar_servico: 'Editou serviço', salvar_configuracoes: 'Mudou configurações' };
function AuditPanel({ audit }: { audit: AuditRow[] }) {
  return <Panel title="Registro de alterações" description="Últimas 100 ações do painel.">
    {!audit.length ? <p className="text-sm text-muted-foreground">Nada registrado ainda.</p> : audit.map(a => <div key={a.id} className="admin-row"><div className="min-w-0"><h3>{auditLabels[a.action] ?? a.action}</h3><p className="break-all">{Object.entries((a.details ?? {}) as Record<string, unknown>).map(([k, v]) => `${k}: ${String(v)}`).join(' · ')}</p></div><span className="text-[11px] text-muted-foreground">{new Date(a.created_at).toLocaleString('pt-BR')}</span></div>)}
  </Panel>;
}

function TopupsPanel({ topups }: { topups: WalletTopup[] }) {
  if (!topups.length) return <Panel title="Recargas" description="Nenhuma recarga solicitada."><p className="text-sm text-muted-foreground">Quando um cliente pedir recarga, ela aparece aqui.</p></Panel>;
  return <Panel title={`Recargas (${topups.length})`} description="Confira o comprovante e libere o saldo na carteira do cliente.">{topups.map(t => <TopupRow key={t.id} topup={t} />)}</Panel>;
}

function TopupRow({ topup }: { topup: WalletTopup }) {
  const [note, setNote] = useState(topup.admin_note);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const review = useServerFn(reviewTopup);
  const queryClient = useQueryClient();
  const open = topup.status === 'aguardando_pagamento' || topup.status === 'em_analise';
  async function decide(approve: boolean) {
    setBusy(true); setMessage('');
    try { await review({ data: { topupId: topup.id, approve, adminNote: note } }); await queryClient.invalidateQueries({ queryKey: ['admin'] }); setMessage(approve ? 'Saldo liberado.' : 'Recarga recusada.'); }
    catch (e) { setMessage(e instanceof Error ? e.message : 'Não foi possível analisar.'); }
    finally { setBusy(false); }
  }
  async function openReceipt() {
    if (!topup.receipt_path) return;
    const { data } = await supabase.storage.from('payment-receipts').createSignedUrl(topup.receipt_path, 600);
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener');
  }
  return <div className="border-b py-5 grid gap-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><div className="flex items-center gap-3 flex-wrap"><span className="order-code">{topup.code}</span><span className={`order-status ${topup.status}`}>{topupStatusLabels[topup.status] ?? topup.status}</span></div><h3 className="text-sm font-semibold mt-1 mb-0">{money(topup.amount_cents)}</h3><p className="text-[11px] text-muted-foreground m-0">{new Date(topup.created_at).toLocaleString('pt-BR')}{topup.receipt_path && <> · <button type="button" className="underline" onClick={() => void openReceipt()}>Ver comprovante</button></>}</p></div>
      {open && <div className="flex gap-2"><Button size="sm" disabled={busy} onClick={() => void decide(true)}>Aprovar</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void decide(false)}>Recusar</Button></div>}
    </div>
    {open && <input value={note} onChange={e => setNote(e.target.value)} maxLength={500} placeholder="Observação ao cliente (opcional)" className="text-xs" />}
    {message && <p className="text-[11px] text-primary m-0">{message}</p>}
  </div>;
}

function MarginAll({ current }: { current: number }) {
  const apply = useServerFn(setMarginForAll);
  const refresh = useRefresh();
  const [value, setValue] = useState(String(current));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  async function go() {
    const margin = Number(value.replace(',', '.'));
    if (!Number.isFinite(margin) || margin < 0) { setMsg('Informe uma margem válida.'); return; }
    if (!window.confirm(`Aplicar ${margin}% de margem a TODOS os serviços? Margens próprias de serviços e categorias serão removidas. Preços manuais continuam.`)) return;
    setBusy(true); setMsg('');
    try { await apply({ data: { margin } }); await refresh(); setMsg(`Margem de ${margin}% aplicada a todos os serviços.`); }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Falhou.'); } finally { setBusy(false); }
  }
  return <div className="info-note flex flex-wrap items-center gap-2 my-3 text-xs"><strong>Margem de lucro para todos os serviços:</strong>
    <input type="number" step="0.5" min="0" aria-label="Margem para todos" className="text-xs w-24" value={value} onChange={e => setValue(e.target.value)} />%
    <Button size="sm" disabled={busy} onClick={() => void go()}><Calculator />{busy ? 'Aplicando…' : 'Aplicar a todos'}</Button>{msg && <span role="status">{msg}</span>}</div>;
}
