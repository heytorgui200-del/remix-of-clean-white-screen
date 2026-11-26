import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ClipboardList, Boxes, SlidersHorizontal, Save, Pencil, ShieldCheck, Wallet, LayoutDashboard, Users, History, RefreshCw, Calculator, Send, Undo2, Ban, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StoreShell } from '@/components/store/shell';
import { adminQuery, catalogQuery } from '@/lib/store.queries';
import { saveService, updateOrderStatus, saveSettings, reviewTopup, syncGsmServices, recalcPrices, adjustBalance, setCustomerBlocked, refundOrder, resendOrder, refreshOrderStatus } from '@/lib/store.functions';
import { serviceCategories, topupStatusLabels, money, pageHead, statusLabels, orderStatuses, type WalletTopup, type Order, type Service, type StoreSettings } from '@/lib/store';
import { supabase } from '@/integrations/supabase/client';

type Tab = 'resumo' | 'pedidos' | 'recargas' | 'clientes' | 'servicos' | 'ajustes' | 'registro';
type ServiceCategory = (typeof serviceCategories)[number];
type AdminData = Extract<Awaited<ReturnType<typeof adminQuery.queryFn & {}>>, { allowed: true }>;
type Customer = AdminData['customers'][number];
type AuditRow = AdminData['audit'][number];
const tabs: { id: Tab; label: string; icon: typeof ClipboardList }[] = [
  { id: 'resumo', label: 'Resumo', icon: LayoutDashboard },
  { id: 'pedidos', label: 'Pedidos', icon: ClipboardList },
  { id: 'recargas', label: 'Recargas', icon: Wallet },
  { id: 'clientes', label: 'Clientes', icon: Users },
  { id: 'servicos', label: 'Serviços', icon: Boxes },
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
  const { data: { settings } } = useSuspenseQuery(catalogQuery);
  const [tab, setTab] = useState<Tab>('resumo');
  if (!data.allowed) return <StoreShell><div className="site-container page-section empty-state"><ShieldCheck /><h2>Acesso restrito</h2><p>Esta área é exclusiva do administrador da loja.</p></div></StoreShell>;
  const pendingTopups = data.topups.filter(t => t.status === 'em_analise' || t.status === 'aguardando_pagamento').length;
  const pendingOrders = data.orders.filter(o => o.status === 'em_analise').length;
  return <StoreShell>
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
      {tab === 'servicos' && <ServicesPanel services={data.services} settings={settings} />}
      {tab === 'ajustes' && <SettingsPanel settings={settings} />}
      {tab === 'registro' && <AuditPanel audit={data.audit} />}
    </div>
  </StoreShell>;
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
    { label: 'Saldo no GSM Global Server', value: gsm && 'credit' in gsm ? `US$ ${gsm.credit.toFixed(2)}` : 'Indisponível', hint: gsm && 'credit' in gsm ? (gsm.credit < 5 ? 'Recarregue para vender' : 'Conectado') : (gsm && 'error' in gsm ? gsm.error : ''), warn: !gsm || !('credit' in gsm) || gsm.credit < 5 },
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

function ServicesPanel({ services, settings }: { services: Service[]; settings: StoreSettings }) {
  const [editing, setEditing] = useState<Service | null>(null);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const sync = useServerFn(syncGsmServices);
  const recalc = useServerFn(recalcPrices);
  const refresh = useRefresh();
  const term = q.trim().toLowerCase();
  const list = services.filter(s => !term || `${s.title} ${s.group_name} ${s.brand} ${s.category}`.toLowerCase().includes(term));
  async function doSync() {
    setBusy(true); setMessage('');
    try { const r = await sync(); await refresh(); setMessage(`${r.total} serviços lidos: ${r.created} novos, ${r.updated} atualizados, ${r.hidden} ocultados.`); }
    catch (e) { setMessage(errMsg(e, 'Falha ao sincronizar.')); } finally { setBusy(false); }
  }
  async function doRecalc() {
    if (!confirm(`Recalcular todos os preços com cotação R$ ${Number(settings.usd_rate).toFixed(2)} e margem ${Number(settings.default_margin_pct)}%?`)) return;
    setBusy(true); setMessage('');
    try { const r = await recalc(); await refresh(); setMessage(`${r.updated} preços recalculados.`); }
    catch (e) { setMessage(errMsg(e, 'Falha ao recalcular.')); } finally { setBusy(false); }
  }
  return <Panel title={`Serviços (${services.filter(s => s.active).length} na loja)`} description={`Preço = custo US$ × R$ ${Number(settings.usd_rate).toFixed(2)} × (1 + margem). Margem padrão ${Number(settings.default_margin_pct)}%. ${settings.last_sync_at ? `Última sincronização: ${new Date(settings.last_sync_at).toLocaleString('pt-BR')}.` : ''}`}
    actions={<div className="flex gap-2 flex-wrap"><Button size="sm" disabled={busy} onClick={() => void doSync()}><RefreshCw className={busy ? 'animate-spin' : ''} />Sincronizar agora</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => void doRecalc()}><Calculator />Recalcular preços</Button></div>}>
    {message && <p className="info-note mb-4 text-xs">{message}</p>}
    {editing && <ServiceForm service={editing} onDone={() => setEditing(null)} />}
    <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar serviço…" className="text-xs max-w-xs my-4" />
    <div>{list.map(service => <div key={service.id} className="admin-row" data-inactive={!service.active}>
      <div className="min-w-0"><h3>{service.title}</h3><p>{service.category} · {service.group_name || service.brand}{service.active ? '' : ' · oculto'}{service.margin_pct !== null ? ` · margem ${Number(service.margin_pct)}%` : ''}</p></div>
      <span className="text-[11px] text-muted-foreground">{service.cost_usd !== null ? `US$ ${Number(service.cost_usd).toFixed(2)}` : 'manual'}</span>
      <span className="text-xs font-bold">{money(service.price_cents)}</span>
      <Button variant="ghost" size="icon" title={`Editar ${service.title}`} onClick={() => setEditing(service)}><Pencil /></Button>
    </div>)}</div>
  </Panel>;
}

function ServiceForm({ service, onDone }: { service: Service; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const store = useServerFn(saveService);
  const refresh = useRefresh();
  const synced = service.cost_usd !== null;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage('');
    const form = new FormData(event.currentTarget);
    const marginRaw = String(form.get('margin_pct') ?? '').trim();
    try {
      await store({ data: {
        id: service.id, title: String(form.get('title') ?? ''), description: String(form.get('description') ?? ''),
        category: String(form.get('category') ?? 'FRP') as ServiceCategory, brand: String(form.get('brand') ?? ''),
        price_cents: Math.round(Number(form.get('price')) * 100), delivery_time: String(form.get('delivery_time') ?? ''),
        active: form.get('active') === 'on', featured: form.get('featured') === 'on', provider_service_id: service.provider_service_id,
        margin_pct: marginRaw === '' ? null : Number(marginRaw),
      } });
      await refresh(); onDone();
    } catch (e) { setMessage(errMsg(e, 'Não foi possível salvar o serviço.')); }
    finally { setBusy(false); }
  }
  return <form onSubmit={submit} className="form-stack bg-card border p-5 rounded-lg mb-4">
    <div className="eyebrow">Editando serviço</div>
    <div className="form-field"><label htmlFor="title">Nome</label><input id="title" name="title" required minLength={3} maxLength={120} defaultValue={service.title} /></div>
    <div className="two-fields">
      <div className="form-field"><label htmlFor="category">Categoria</label><select id="category" name="category" defaultValue={service.category}>{serviceCategories.map(v => <option key={v} value={v}>{v}</option>)}</select></div>
      <div className="form-field"><label htmlFor="brand">Marca</label><input id="brand" name="brand" required maxLength={60} defaultValue={service.brand} /></div>
    </div>
    <div className="two-fields">
      {synced ? <div className="form-field"><label htmlFor="margin_pct">Margem própria (%) <span className="text-muted-foreground font-normal">vazio = padrão</span></label><input id="margin_pct" name="margin_pct" type="number" step="0.5" min="-50" max="1000" defaultValue={service.margin_pct ?? ''} /><input type="hidden" name="price" value={service.price_cents / 100} /></div>
        : <div className="form-field"><label htmlFor="price">Preço (R$)</label><input id="price" name="price" type="number" min="1" step="0.01" required defaultValue={service.price_cents / 100} /></div>}
      <div className="form-field"><label htmlFor="delivery_time">Prazo</label><input id="delivery_time" name="delivery_time" required maxLength={80} defaultValue={service.delivery_time} /></div>
    </div>
    <div className="form-field"><label htmlFor="description">Descrição</label><textarea id="description" name="description" rows={3} maxLength={1500} defaultValue={service.description} /></div>
    <label className="checkbox-label"><input type="checkbox" name="active" defaultChecked={service.active} /><span>Visível na loja</span></label>
    <label className="checkbox-label"><input type="checkbox" name="featured" defaultChecked={service.featured} /><span>Destaque</span></label>
    {message && <p className="text-[11px] text-destructive m-0">{message}</p>}
    <div className="flex gap-2"><Button type="submit" disabled={busy}><Save />{busy ? 'Salvando…' : 'Salvar'}</Button><Button type="button" variant="outline" onClick={onDone}>Cancelar</Button></div>
  </form>;
}

function SettingsPanel({ settings }: { settings: StoreSettings }) {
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
      } });
      await refresh();
      setMessage('Salvo. Se mudou cotação ou margem, use "Recalcular preços" em Serviços.');
    } catch (e) { setMessage(errMsg(e, 'Não foi possível salvar.')); }
    finally { setBusy(false); }
  }
  return <Panel title="Configurações" description="Preços, PIX e canais de atendimento.">
    <form onSubmit={submit} className="form-stack settings-form">
      <div className="two-fields">
        <div className="form-field"><label htmlFor="usd_rate">Cotação do dólar (R$)</label><input id="usd_rate" name="usd_rate" type="number" step="0.01" min="0.5" max="50" required defaultValue={Number(settings.usd_rate)} /></div>
        <div className="form-field"><label htmlFor="default_margin_pct">Margem de lucro padrão (%)</label><input id="default_margin_pct" name="default_margin_pct" type="number" step="0.5" min="0" max="1000" required defaultValue={Number(settings.default_margin_pct)} /></div>
      </div>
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

const auditLabels: Record<string, string> = { sincronizar_servicos: 'Sincronizou serviços', recalcular_precos: 'Recalculou preços', ajustar_saldo: 'Ajustou saldo', bloquear_cliente: 'Bloqueou cliente', desbloquear_cliente: 'Desbloqueou cliente', estornar_pedido: 'Cancelou/estornou pedido', salvar_servico: 'Editou serviço', salvar_configuracoes: 'Mudou configurações' };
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
