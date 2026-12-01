import { useMemo, useRef, useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Wallet, ArrowLeft, ArrowDownLeft, ArrowUpRight, RotateCcw, Clock, QrCode, Sparkles, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { useAuth } from '@/components/store/auth-provider';
import { catalogQuery, myWalletQuery } from '@/lib/store.queries';
import { PixCharge } from '@/components/store/pix-charge';
import { buildTimeline, favoriteService, parseBonusTiers, rentalsFor, reservedCents, suggestedPreset, topupBonusCents, type TimelineKind, type WalletOrder } from '@/lib/wallet-rules';
import { money, pageHead, topupSchema, type WalletTopup } from '@/lib/store';

const presets = [2000, 5000, 10000, 20000];
const filters: { key: 'tudo' | TimelineKind; label: string }[] = [{ key: 'tudo', label: 'Tudo' }, { key: 'recarga', label: 'Recargas' }, { key: 'compra', label: 'Compras' }, { key: 'estorno', label: 'Estornos' }];
const kindIcon = { recarga: ArrowDownLeft, compra: ArrowUpRight, estorno: RotateCcw, pendente: Clock } as const;

export const Route = createFileRoute('/_authenticated/carteira')({
  head: () => pageHead('Minha carteira', 'Consulte seu saldo, recarregue via PIX e acompanhe o extrato da sua carteira QuebrouFRP.'),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(myWalletQuery), context.queryClient.ensureQueryData(catalogQuery)]),
  pendingComponent: WalletSkeleton,
  component: WalletPage,
});

function WalletSkeleton() {
  return <section className="site-container page-section wallet-v2" aria-busy="true" aria-label="Carregando carteira">
    <div className="skel skel-hero" /><div className="amount-grid">{[0, 1, 2, 3].map(i => <div key={i} className="skel skel-chip" />)}</div><div className="skel skel-row" /><div className="skel skel-row" />
  </section>;
}

function fieldsText(f: unknown) {
  if (!f || typeof f !== 'object') return '';
  return Object.values(f as Record<string, unknown>).filter(v => typeof v === 'string' && v).join(' · ');
}

function WalletPage() {
  const { data: wallet } = useSuspenseQuery(myWalletQuery);
  const { data: { settings, services } } = useSuspenseQuery(catalogQuery);
  const { refreshWallet } = useAuth();
  const queryClient = useQueryClient();
  const orders = (wallet.orders ?? []) as WalletOrder[];
  const tiers = parseBonusTiers(settings.topup_bonus);
  const fav = favoriteService(orders);
  const cheapest = services.filter(s => s.category === 'Aluguel de ferramentas').reduce<{ title: string; price_cents: number } | null>((m, s) => (m && m.price_cents <= s.price_cents ? m : s), null);
  const unit = fav ?? cheapest;
  const units = unit ? rentalsFor(wallet.balance_cents, unit.price_cents) : 0;
  const reserved = reservedCents(orders);
  const suggested = suggestedPreset(orders, presets);
  const [picked, setPicked] = useState<number | 'outro'>(suggested ?? 5000);
  const [other, setOther] = useState('');
  const amountCents = picked === 'outro' ? Math.round(Number(other.replace(',', '.')) * 100) : picked;
  const validAmount = Number.isFinite(amountCents) && amountCents >= 500 && amountCents <= 1000000;
  const [sheet, setSheet] = useState(false);
  const [pixKey, setPixKey] = useState(0);
  const [filter, setFilter] = useState<'tudo' | TimelineKind>('tudo');
  const rechargeRef = useRef<HTMLDivElement>(null);
  const pendingManual: WalletTopup[] = [];
  const orderById = useMemo(() => new Map(orders.map(o => [o.id, o])), [orders]);
  const timeline = useMemo(() => buildTimeline(wallet.transactions, pendingManual.map(t => ({ id: t.id, amount_cents: t.amount_cents, label: `Recarga ${t.code} aguardando pagamento`, created_at: t.created_at }))), [wallet.transactions, pendingManual]);
  const shown = filter === 'tudo' ? timeline : timeline.filter(i => i.kind === filter || (filter === 'recarga' && i.kind === 'pendente'));
  const refresh = async () => { await queryClient.invalidateQueries({ queryKey: ['my-wallet'] }); await refreshWallet(); };

  return <section className="site-container page-section wallet-v2">
    <Link to="/" className="store-breadcrumb"><ArrowLeft size={12} />Voltar à loja</Link>
    <div className="wallet-hero">
      <div className="wallet-hero-top"><span className="eyebrow"><Wallet size={14} />Carteira</span>{settings.demo_mode && <span className="test-badge">Modo teste</span>}</div>
      <div className="wallet-hero-value">{money(wallet.balance_cents)}</div>
      {unit && units > 0 && <p className="wallet-hero-units">≈ {units} {units === 1 ? 'compra' : 'compras'} de {unit.title}</p>}
      {reserved > 0 && <p className="wallet-hero-reserved"><Clock size={13} />{money(reserved)} reservado em pedidos em andamento</p>}
    </div>

    <div className="wallet-recharge" ref={rechargeRef} id="recarregar">
      <h2>Recarregar via PIX</h2>
      <div className="amount-grid" role="radiogroup" aria-label="Valor da recarga">
        {presets.map(v => { const b = topupBonusCents(v, tiers); const pct = tiers.filter(t => v >= t.min_cents).reduce((m, t) => Math.max(m, t.pct), 0); return <button key={v} type="button" role="radio" aria-checked={picked === v} className={`amount-chip${picked === v ? ' on' : ''}`} onClick={() => setPicked(v)}>
          {pct > 0 && <span className="amount-bonus">+{pct}%</span>}
          {suggested === v && <span className="amount-suggest"><Sparkles size={10} />Sugerido para você</span>}
          <strong>{money(v)}</strong><small>Você recebe {money(v + b)}</small>
        </button>; })}
      </div>
      <button type="button" className={`amount-other${picked === 'outro' ? ' on' : ''}`} aria-expanded={picked === 'outro'} onClick={() => setPicked('outro')}>Outro valor</button>
      {picked === 'outro' && <div className="form-field"><label htmlFor="amount">Quanto você quer colocar (R$)</label><input id="amount" inputMode="decimal" autoFocus placeholder="Ex.: 35" value={other} onChange={e => setOther(e.target.value)} />{other && !validAmount && <span className="form-error">Escolha entre R$ 5,00 e R$ 10.000,00.</span>}</div>}
      <Button type="button" size="lg" className="w-full wallet-cta" disabled={!validAmount} onClick={() => { setPixKey(k => k + 1); setSheet(true); }}><QrCode />Gerar PIX · {validAmount ? money(amountCents) : 'R$ —'}</Button>
      <p className="text-xs text-muted-foreground m-0">O saldo entra sozinho assim que o PIX é confirmado. Não precisa enviar comprovante.</p>
    </div>

    <div className="wallet-history">
      <h2>Histórico</h2>
      <div className="timeline-filters" role="tablist" aria-label="Filtrar histórico">{filters.map(f => <button key={f.key} type="button" role="tab" aria-selected={filter === f.key} className={filter === f.key ? 'on' : ''} onClick={() => setFilter(f.key)}>{f.label}</button>)}</div>
      {shown.length ? <ol className="timeline">{shown.map(i => { const Icon = kindIcon[i.kind]; const o = i.order_id ? orderById.get(i.order_id) : undefined; return <li key={i.id} className={`tl-item tl-${i.kind}`}>
        <span className="tl-icon" aria-hidden><Icon size={16} /></span>
        <span className="tl-body"><span className="tl-label">{o ? o.service_title : i.label}</span>
          <span className="tl-meta">{new Date(i.at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}{o && fieldsText(o.provider_fields) ? ` · ${fieldsText(o.provider_fields)}` : ''}{i.kind === 'pendente' ? ' · aguardando pagamento' : ''}</span>
          {o && i.kind === 'compra' && <span className="tl-actions"><Link to="/pedido/$id" params={{ id: o.id }} className="tl-link">Ver pedido</Link><Link to="/" search={{ service: o.service_id }} className="tl-link"><RefreshCw size={12} />Comprar de novo</Link></span>}
        </span>
        <strong className="tl-amount">{i.amount_cents > 0 ? '+' : '−'}{money(Math.abs(i.amount_cents))}</strong>
      </li>; })}</ol>
      : <div className="timeline-empty"><span className="timeline-empty-art" aria-hidden><Wallet size={34} /></span><p>{filter === 'tudo' ? 'Sua carteira ainda não tem movimentações.' : 'Nada por aqui neste filtro.'}</p>{filter === 'tudo' && <Button type="button" onClick={() => rechargeRef.current?.scrollIntoView({ behavior: 'smooth' })}>Faça sua primeira recarga</Button>}</div>}
    </div>

    <div className="wallet-fab"><Button type="button" size="lg" className="w-full" onClick={() => rechargeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}><QrCode />Recarregar</Button></div>

    <Sheet open={sheet} onOpenChange={setSheet}>
      <SheetContent side="bottom" className="pix-sheet">
        <SheetHeader className="text-left"><SheetTitle>Pagamento PIX</SheetTitle><SheetDescription>Pague no app do seu banco. O saldo cai sozinho aqui.</SheetDescription></SheetHeader>
        {sheet && validAmount && <PixCharge key={pixKey} amountCents={amountCents} bonusCents={topupBonusCents(amountCents, tiers)} label={`Gerar PIX · ${money(amountCents)}`} onPaid={refresh} />}
      </SheetContent>
    </Sheet>
  </section>;
}

