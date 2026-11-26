import { useRef, useState, type FormEvent } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Wallet, Copy, Check, UploadCloud, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/store/auth-provider';
import { StoreShell } from '@/components/store/shell';
import { catalogQuery, myWalletQuery } from '@/lib/store.queries';
import { requestTopup, submitTopupReceipt } from '@/lib/store.functions';
import { canSubmitTopupReceipt, money, pageHead, topupSchema, topupStatusLabels, type WalletTopup } from '@/lib/store';

const presets = [2000, 5000, 10000, 20000];

export const Route = createFileRoute('/_authenticated/carteira')({
  head: () => pageHead('Minha carteira', 'Consulte seu saldo, recarregue via PIX e acompanhe o extrato da sua carteira QuebrouFRP.'),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(myWalletQuery), context.queryClient.ensureQueryData(catalogQuery)]),
  component: WalletPage,
});

function WalletPage() {
  const { data: wallet } = useSuspenseQuery(myWalletQuery);
  const { data: { settings } } = useSuspenseQuery(catalogQuery);
  const { refreshWallet } = useAuth();
  const queryClient = useQueryClient();
  const create = useServerFn(requestTopup);
  const [amount, setAmount] = useState('50');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = wallet.topups.filter(canSubmitTopupReceipt);

  async function submit(e: FormEvent) {
    e.preventDefault(); setError('');
    const parsed = topupSchema.safeParse({ amountCents: Math.round(Number(amount.replace(',', '.')) * 100) });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Valor inválido.'); return; }
    setBusy(true);
    try { await create({ data: parsed.data }); await queryClient.invalidateQueries({ queryKey: ['my-wallet'] }); }
    catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível criar a recarga.'); }
    finally { setBusy(false); }
  }

  return <StoreShell><section className="site-container page-section">
    <Link to="/" className="store-breadcrumb"><ArrowLeft size={12} />Voltar à loja</Link>
    <h1 className="store-title">Carteira</h1>
    <div className="wallet-grid">
      <div className="grid gap-5">
        <div className="wallet-card">
          <div className="eyebrow"><Wallet size={14} />Saldo disponível</div>
          <div className="wallet-balance-value">{money(wallet.balance_cents)}</div>
          <p className="text-xs text-muted-foreground m-0">Use o saldo para comprar serviços na hora, sem enviar comprovante a cada pedido.</p>
        </div>
        <form className="wallet-card form-stack" onSubmit={submit}>
          <h2 className="text-lg font-bold m-0">Recarregar via PIX</h2>
          <div className="preset-amounts">{presets.map(v => <Button key={v} type="button" size="sm" variant={Number(amount) * 100 === v ? 'default' : 'outline'} onClick={() => setAmount(String(v / 100))}>{money(v)}</Button>)}</div>
          <div className="form-field"><label htmlFor="amount">Outro valor (R$)</label><input id="amount" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></div>
          {error && <p role="alert" className="form-error m-0">{error}</p>}
          <Button type="submit" disabled={busy}>{busy ? 'Gerando…' : 'Gerar recarga'}</Button>
          {settings.demo_mode && <div className="info-note warning-note">Demonstração: não faça transferências. A chave PIX é de teste.</div>}
        </form>
      </div>
      <div className="grid gap-5">
        {pending.map(t => <PendingTopup key={t.id} topup={t} pixKey={settings.pix_key} recipient={settings.pix_recipient} onDone={async () => { await queryClient.invalidateQueries({ queryKey: ['my-wallet'] }); await refreshWallet(); }} />)}
        <div className="wallet-card">
          <h2 className="text-lg font-bold mb-3">Recargas</h2>
          {wallet.topups.length ? wallet.topups.map(t => <div className="tx-row" key={t.id}><span><span className="order-code">{t.code}</span><span className="block text-xs text-muted-foreground">{new Date(t.created_at).toLocaleString('pt-BR')}</span></span><span className="flex items-center gap-3"><span className={`order-status ${t.status}`}>{topupStatusLabels[t.status] ?? t.status}</span><strong>{money(t.amount_cents)}</strong></span></div>) : <p className="text-sm text-muted-foreground m-0">Nenhuma recarga ainda.</p>}
        </div>
        <div className="wallet-card">
          <h2 className="text-lg font-bold mb-3">Extrato</h2>
          {wallet.transactions.length ? wallet.transactions.map(tx => <div className="tx-row" key={tx.id}><span><span className="block">{tx.description}</span><span className="block text-xs text-muted-foreground">{new Date(tx.created_at).toLocaleString('pt-BR')}</span></span><span className={tx.amount_cents > 0 ? 'tx-positive' : 'tx-negative'}>{tx.amount_cents > 0 ? '+' : '−'}{money(Math.abs(tx.amount_cents))}</span></div>) : <p className="text-sm text-muted-foreground m-0">Sem movimentações.</p>}
        </div>
      </div>
    </div>
  </section></StoreShell>;
}

function PendingTopup({ topup, pixKey, recipient, onDone }: { topup: WalletTopup; pixKey: string; recipient: string; onDone: () => Promise<void> }) {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const send = useServerFn(submitTopupReceipt);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function upload(e: FormEvent) {
    e.preventDefault(); setError('');
    const file = fileRef.current?.files?.[0];
    if (!file || !user) { setError('Escolha a imagem ou PDF do comprovante.'); return; }
    setBusy(true);
    try {
      const safe = file.name.replace(/[^\w.-]/g, '_').slice(-60);
      const path = `${user.id}/recarga-${topup.id}-${Date.now()}-${safe}`;
      const up = await supabase.storage.from('payment-receipts').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false });
      if (up.error) throw up.error;
      await send({ data: { topupId: topup.id, path } });
      await onDone();
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível enviar.'); }
    finally { setBusy(false); }
  }
  return <form className="wallet-card form-stack" onSubmit={upload}>
    <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-bold m-0">Pague {money(topup.amount_cents)}</h2><span className="order-code">{topup.code}</span></div>
    <div className="copy-field m-0"><code>{pixKey}</code><Button type="button" variant="outline" size="sm" onClick={() => { void navigator.clipboard.writeText(pixKey).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); }); }}>{copied ? <Check /> : <Copy />}{copied ? 'Copiado' : 'Copiar'}</Button></div>
    <p className="text-xs text-muted-foreground m-0">Favorecido: <strong className="text-foreground">{recipient}</strong></p>
    <div className="receipt-upload"><UploadCloud size={22} /><input ref={fileRef} type="file" accept="image/*,application/pdf" required aria-label="Comprovante da recarga" /></div>
    {error && <p role="alert" className="form-error m-0">{error}</p>}
    <Button type="submit" disabled={busy}>{busy ? 'Enviando…' : 'Enviar comprovante'}</Button>
  </form>;
}
