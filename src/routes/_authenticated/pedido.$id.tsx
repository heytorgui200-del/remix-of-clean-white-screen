import { useRef, useState, type FormEvent } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { RefreshCw, Copy, Check, UploadCloud, ShieldCheck, ArrowLeft, Clock3, FileCheck2, Eye, EyeOff, Download, MessageCircle, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/store/auth-provider';
import { CopyValue } from '@/components/store/copy-value';
import { OrderSteps } from '@/components/store/order-steps';
import { displayTitle } from '@/lib/service-title';
import { toolInstaller } from '@/lib/checkout-mode';
import { catalogQuery, orderQuery } from '@/lib/store.queries';
import { money, pageHead, statusLabels, canSubmitReceipt } from '@/lib/store';
import { submitReceipt, refreshOrderStatus } from '@/lib/store.functions';

export const Route = createFileRoute('/_authenticated/pedido/$id')({
  head: () => pageHead('Meu pedido e resultado', 'Acompanhe o atendimento e receba seu resultado ou acesso com segurança na QuebrouFRP.'),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(orderQuery(params.id)),
  component: OrderDetail,
});

function OrderDetail() {
  const { id } = Route.useParams();
  const { data: order, refetch, isFetching, error: readError } = useSuspenseQuery({ ...orderQuery(id), refetchInterval: 15_000 });
  const { data: { settings, services } } = useSuspenseQuery(catalogQuery);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [copied, setCopied] = useState(false);
  const sendReceipt = useServerFn(submitReceipt);
  const canSend = canSubmitReceipt(order) && Boolean(user);
  const refreshStatus = useServerFn(refreshOrderStatus);
  const [checking, setChecking] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const orderService = services.find(s => s.id === order.service_id);
  const isRental = orderService ? orderService.category === 'Aluguel de ferramentas' : /\brent\b|rental|aluguel|alquiler/i.test(order.service_title);
  const installer = isRental ? toolInstaller(order.service_title) : null;
  async function checkStatus() {
    setChecking(true); setError('');
    try { if (order.provider_order_id && order.status === 'em_andamento') await refreshStatus({ data: { id: order.id } }); await refetch(); await queryClient.invalidateQueries({ queryKey: ['my-orders'] }); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível consultar.'); }
    finally { setChecking(false); }
  }

  async function copyKey() {
    try { await navigator.clipboard.writeText(settings.pix_key); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setError('Copie a chave manualmente.'); }
  }

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setDone('');
    const file = fileRef.current?.files?.[0];
    if (!file || !user) { setError('Escolha uma imagem ou PDF do comprovante.'); return; }
    setBusy(true);
    try {
      // O caminho precisa começar com o id do cliente: é assim que o comprovante fica só com ele.
      const safe = file.name.replace(/[^\w.-]/g, '_').slice(-60);
      const path = `${user.id}/${order.id}-${Date.now()}-${safe}`;
      const uploaded = await supabase.storage.from('payment-receipts').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false });
      if (uploaded.error) throw uploaded.error;
      await sendReceipt({ data: { orderId: order.id, path } });
      await queryClient.invalidateQueries({ queryKey: ['order', order.id] });
      await queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      if (fileRef.current) fileRef.current.value = '';
      setDone('Comprovante enviado. Nossa equipe vai conferir e atualizar o status.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível enviar o comprovante.'); }
    finally { setBusy(false); }
  }

  async function openReceipt() {
    if (!order.receipt_path) return;
    const { data } = await supabase.storage.from('payment-receipts').createSignedUrl(order.receipt_path, 600);
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener');
  }

  return <>
    <section className="site-container page-section order-page">
      <Button variant="link" asChild className="back-link"><Link to="/minha-conta"><ArrowLeft />Voltar aos pedidos</Link></Button>
      <div className="page-title-row"><div><p className="eyebrow">{order.code}{order.is_demo ? ' · Demonstração' : ''}</p><h1 className="store-title">Seu pedido</h1></div><Button variant="outline" size="sm" disabled={checking || isFetching} onClick={() => void checkStatus()}><RefreshCw className={checking || isFetching ? 'animate-spin' : ''} />{checking ? 'Atualizando…' : 'Atualizar'}</Button></div>
      <div className="order-hero"><h2>{displayTitle({ title: order.service_title })}</h2><div><span className={`order-status ${order.status}`}>{statusLabels[order.status] ?? order.status}</span><strong>{money(order.price_cents)}</strong><span><Clock3 size={15} />{order.delivery_time}</span></div><OrderSteps order={order} /><Button variant="outline" size="sm" asChild className="w-fit"><Link to="/" search={{ service: order.service_id }}><Repeat />Comprar de novo</Link></Button></div>
      {(error || readError) && <p role="alert" className="form-error">{error || 'Não foi possível atualizar. Tente novamente.'}</p>}
      {order.provider_result && order.status === 'concluido' ? <section className="order-delivery"><div className="page-title-row"><h2>{isRental ? 'Seu acesso à ferramenta' : 'Resultado do serviço'}</h2><FileCheck2 className="text-green" /></div>{isRental && <Button variant="outline" size="sm" onClick={() => setRevealed(v => !v)}>{revealed ? <EyeOff /> : <Eye />}{revealed ? 'Ocultar acesso' : 'Revelar acesso'}</Button>}{!isRental || revealed ? <pre className="delivery-text">{order.provider_result}</pre> : <p className="text-muted-foreground">Acesso disponível. Revele para visualizar seus dados.</p>}<CopyValue value={order.provider_result} label={isRental ? 'Copiar acesso' : 'Copiar resultado'} />{installer && <Button variant="link" asChild><a href={installer.url} target="_blank" rel="noopener noreferrer"><Download />Baixar {installer.name}</a></Button>}</section> : null}
      {order.admin_note && <div className="info-note mt-4"><strong>Mensagem da equipe:</strong> {order.admin_note}</div>}
      <div className="payment-layout">
      <div>
        {order.payment_method === 'carteira' ? <div className="payment-section">
          <h2>Pago com saldo da carteira</h2>
          <p>{order.refunded ? 'O valor voltou para sua carteira.' : order.status === 'cancelado' ? 'Pedido cancelado. Consulte a mensagem da equipe.' : order.status === 'concluido' ? 'Atendimento concluído.' : order.provider_order_id ? 'Enviado para processamento. O resultado aparecerá aqui.' : 'Pagamento confirmado. Aguardando processamento.'}</p>
        </div> : <>
        <div className="payment-section">
          <h2>1 · Pague com PIX</h2>
          <p>Copie a chave, faça o pagamento e depois envie o comprovante abaixo. O serviço começa depois da conferência.</p>
          <div className="copy-field"><code>{settings.pix_key}</code><Button variant="outline" size="sm" onClick={() => void copyKey()}>{copied ? <Check /> : <Copy />}{copied ? 'Copiado' : 'Copiar'}</Button></div>
          <p className="text-xs">Favorecido: <strong className="text-foreground">{settings.pix_recipient}</strong></p>
          {settings.demo_mode && <div className="info-note warning-note mt-3 flex items-start gap-3"><ShieldCheck size={18} className="mt-0.5 shrink-0" /><span>Loja em demonstração: não faça transferências. Esta chave é de teste e não recebe pagamentos.</span></div>}
        </div>

        <div className="payment-section">
          <h2>2 · Envie o comprovante</h2>
          {order.receipt_path && <div className="info-note mb-4 flex items-start gap-3"><FileCheck2 size={18} className="mt-0.5 shrink-0" /><span>Comprovante recebido e em análise. <button type="button" className="underline" onClick={() => void openReceipt()}>Abrir arquivo</button></span></div>}
          {canSend ? <form onSubmit={upload} className="receipt-upload">
            <UploadCloud size={26} />
            <p className="m-0">Anexe a foto ou o PDF do comprovante. O arquivo fica guardado na sua conta.</p>
            <input ref={fileRef} type="file" accept="image/*,application/pdf" required aria-label="Comprovante de pagamento" />
            {error && <p role="alert" className="form-error m-0">{error}</p>}
            {done && <div className="info-note m-0">{done}</div>}
            <Button type="submit" size="lg" disabled={busy}>{busy ? 'Enviando…' : 'Enviar comprovante'}</Button>
          </form> : <p>{order.receipt_path ? 'Assim que a equipe confirmar o pagamento, o status muda para em andamento.' : 'Este pedido não aceita novo comprovante no status atual.'}</p>}
        </div>

        </>}
        <div className="payment-section">
          <Button variant="outline" size="sm" asChild><Link to="/suporte"><MessageCircle />Preciso de ajuda</Link></Button>
        </div>
      </div>

      <aside>
        <div className="checkout-summary"><div><h3>{order.service_title}</h3><p>{order.delivery_time}</p></div><strong className="text-primary whitespace-nowrap">{money(order.price_cents)}</strong></div>
        <div className="flex items-center justify-between gap-3 py-4 border-b">
          <span className={`order-status ${order.status}`}>{statusLabels[order.status] ?? order.status}</span>
          {order.is_demo && <span className="category-label">Demonstração</span>}
        </div>
        <dl className="order-detail-list py-5">
          <div><dt>Gerado em</dt><dd>{new Date(order.created_at).toLocaleString('pt-BR')}</dd></div>
          <div><dt>Aparelho ou usuário</dt><dd>{order.device_info}</dd></div>
          <div><dt>Prazo</dt><dd className="flex items-center gap-1.5 justify-end"><Clock3 size={12} className="text-primary" />{order.delivery_time}</dd></div>
          <div><dt>Observações</dt><dd>{order.notes || '—'}</dd></div>
          <div><dt>Valor</dt><dd>{money(order.price_cents)}</dd></div>
        </dl>
        <CopyValue value={order.code} label="Copiar código do pedido" />
      </aside>
      </div>
    </section>
  </>;
}
