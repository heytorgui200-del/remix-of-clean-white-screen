import { useRef, useState, type FormEvent } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { RefreshCw, Copy, Check, UploadCloud, ShieldCheck, ArrowLeft, Clock3, FileCheck2, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/components/store/auth-provider';
import { PageHeading } from '@/components/store/shared';
import { catalogQuery, orderQuery } from '@/lib/store.queries';
import { money, pageHead, statusLabels, canSubmitReceipt } from '@/lib/store';
import { submitReceipt, refreshOrderStatus } from '@/lib/store.functions';

export const Route = createFileRoute('/_authenticated/pedido/$id')({
  head: () => pageHead('Meu pedido', 'Acompanhe o status, as instruções de pagamento via PIX e o envio do comprovante do seu pedido QuebrouFRP.'),
  loader: ({ context, params }) => context.queryClient.ensureQueryData(orderQuery(params.id)),
  component: OrderDetail,
});

function OrderDetail() {
  const { id } = Route.useParams();
  const { data: order } = useSuspenseQuery(orderQuery(id));
  const { data: { settings } } = useSuspenseQuery(catalogQuery);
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
  async function checkStatus() {
    setChecking(true); setError('');
    try { await refreshStatus({ data: { id: order.id } }); await queryClient.invalidateQueries({ queryKey: ['order', order.id] }); }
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
    <PageHeading title={`Pedido ${order.code}`} description="Confira as instruções de pagamento, envie o comprovante e acompanhe o andamento do atendimento." eyebrow="Meu pedido" />
    <section className="site-container page-section payment-layout">
      <div>
        {order.payment_method === 'carteira' ? <div className="payment-section">
          <h2>Pago com saldo da carteira</h2>
          <p>{order.refunded ? 'Este pedido foi cancelado e o valor voltou para sua carteira.' : order.provider_order_id ? 'Seu pedido já foi enviado e está sendo processado. Atualize para ver o resultado.' : 'Pagamento confirmado. O pedido está sendo processado.'}</p>
          {order.provider_order_id && order.status === 'em_andamento' && <Button variant="outline" size="sm" disabled={checking} onClick={() => void checkStatus()}><RefreshCw className={checking ? 'animate-spin' : ''} />{checking ? 'Consultando…' : 'Atualizar status'}</Button>}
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
        {order.provider_result && order.status === 'concluido' && <div className="payment-section"><h2>Seu resultado / dados de acesso</h2><p>Entregue aqui no site. Copie e guarde.</p><div className="copy-field"><code className="break-all">{order.provider_result}</code></div></div>}

        <div className="payment-section">
          <h2>3 · Acompanhe</h2>
          <p>Guarde o código <strong className="text-foreground">{order.code}</strong>. Ele identifica seu atendimento no suporte.</p>
          <Button variant="outline" size="sm" asChild className="mt-2"><Link to="/suporte">Falar com o suporte</Link></Button>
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
        {order.admin_note && <div className="info-note flex items-start gap-3"><QrCode size={18} className="mt-0.5 shrink-0" /><span><strong>Mensagem da equipe:</strong> {order.admin_note}</span></div>}
        <Button variant="ghost" size="sm" asChild className="mt-5"><Link to="/minha-conta"><ArrowLeft />Voltar aos pedidos</Link></Button>
      </aside>
    </section>
  </>;
}
