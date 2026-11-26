import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { ShoppingBag, ArrowRight, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useAuth } from './auth-provider';
import { serviceTypes } from '@/lib/gsm-mapping';
import { money, orderSchema, serviceFields, type Service } from '@/lib/store';
import { placeOrder, checkServiceLive } from '@/lib/store.functions';
import { useQueryClient } from '@tanstack/react-query';

export function OrderDialog({ service, open, onOpenChange }: { service: Service; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { user, ready, balanceCents, refreshWallet } = useAuth();
  const [method, setMethod] = useState<'pix' | 'carteira'>('pix');
  const canWallet = balanceCents >= service.price_cents;
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const createOrder = useServerFn(placeOrder);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isDevice = service.category === 'Serviços IMEI';
  const isRental = service.category === 'Aluguel de ferramentas';
  const hours = service.title.match(/(\d+)\s*(h|hr|hrs|hora|horas|hours?)\b/i)?.[1];
  const receives = isRental ? `Login de acesso à ferramenta${hours ? ` por ${hours} horas` : ''}, mostrado na tela do pedido` : isDevice ? 'O resultado do serviço na tela do pedido' : 'Os créditos ou a ativação na sua conta da ferramenta';
  const checkLive = useServerFn(checkServiceLive);
  const [live, setLive] = useState<'checking' | 'ok' | 'inactive' | 'changed' | 'unknown'>('checking');
  useEffect(() => { if (!open) return; let on = true; setLive('checking'); checkLive({ data: { serviceId: service.id } }).then(r => { if (on) setLive(r.status); }).catch(() => { if (on) setLive('unknown'); }); return () => { on = false; }; }, [open, service.id, checkLive]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    const form = new FormData(event.currentTarget);
    const fields = Object.fromEntries(serviceFields(service).map(f => [f.key, String(form.get(`f:${f.key}`) ?? '').trim()]).filter(([, v]) => v));
    const parsed = orderSchema.safeParse({ serviceId: service.id, fields, notes: form.get('notes') || '', authorized: form.get('authorized') === 'on', paymentMethod: method });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || 'Confira os dados.'); return; }
    setBusy(true);
    try {
      const order = await createOrder({ data: parsed.data });
      await queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      if (method === 'carteira') { await queryClient.invalidateQueries({ queryKey: ['my-wallet'] }); await refreshWallet(); }
      onOpenChange(false);
      await navigate({ to: '/pedido/$id', params: { id: order.id } });
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível criar o pedido.'); }
    finally { setBusy(false); }
  }
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="dialog-scroll"><DialogHeader><div className="eyebrow mb-3"><ShoppingBag size={14}/>Novo pedido</div><DialogTitle>Vamos resolver isso.</DialogTitle><DialogDescription>Confira o serviço e informe os dados para continuar.</DialogDescription></DialogHeader><div className="checkout-summary"><div><h3>{service.title}</h3><p>{service.delivery_time}</p></div><strong className="text-primary whitespace-nowrap">{money(service.price_cents)}</strong></div><div className="info-note text-xs"><strong className="block mb-1">Confira antes de comprar</strong><ul className="m-0 pl-4 list-disc space-y-0.5"><li>Categoria: <b>{service.category}</b>{service.subcategory ? <> · {service.subcategory}</> : null}</li>{isDevice && service.service_type !== 'outros' && <li>Tipo: <b>{serviceTypes[service.service_type] ?? 'Outros'}</b></li>}{isDevice && service.region !== 'Global' && <li>Região: <b>{service.region}</b>{service.region !== 'Brasil' ? ' — confirme se o aparelho é dessa região/operadora' : ''}</li>}<li>Você recebe: <b>{receives}</b></li><li>Você vai precisar de: <b>{serviceFields(service).map(f => f.label).join(', ')}</b></li><li>Prazo informado: <b>{service.delivery_time}</b></li></ul><span className="block mt-1 font-semibold" role="status">{live === 'checking' ? 'Conferindo com o fornecedor…' : live === 'ok' ? '✓ Disponível agora no fornecedor' : live === 'inactive' ? '⚠ O fornecedor pausou este serviço agora. Fale com o suporte antes de pagar.' : live === 'changed' ? '⚠ O fornecedor mudou o valor deste serviço há pouco; o preço pode ser atualizado em breve.' : 'Não foi possível conferir com o fornecedor agora.'}</span><span className="block mt-1 text-muted-foreground">Em dúvida se é o serviço certo? Fale com o suporte antes de pagar.</span></div>{!ready ? <p className="text-sm text-muted-foreground">Carregando sua conta…</p> : !user ? <div className="form-stack"><p className="text-sm text-muted-foreground leading-relaxed">Entre ou crie sua conta para acompanhar o pedido com segurança.</p><Button asChild><Link to="/auth" search={{ service: service.id }}>Entrar para continuar<ArrowRight/></Link></Button></div> : <form onSubmit={submit} className="form-stack">{serviceFields(service).map((f, i) => <div className="form-field" key={f.key}><label htmlFor={`f-${i}`}>{f.label}{!f.required && <span className="text-muted-foreground font-normal"> (opcional)</span>}</label><input id={`f-${i}`} name={`f:${f.key}`} required={f.required} maxLength={300} {...(f.pattern ? { pattern: f.pattern.replace(/^\^|\$$/g, '') } : {})} autoComplete="off" /></div>)}<div className="form-field"><label htmlFor="notes">Observações <span className="text-muted-foreground font-normal">(opcional)</span></label><textarea id="notes" name="notes" rows={3} maxLength={1500} placeholder={isDevice ? 'Versão do sistema, detalhes do aparelho ou informações adicionais' : 'Alguma informação extra para o pedido'}/></div><div className="form-field"><span className="text-[13px] font-semibold">Forma de pagamento</span><div className="payment-choice"><button type="button" className="payment-option" data-active={method === 'pix'} onClick={() => setMethod('pix')}><strong className="text-sm">PIX</strong><span className="text-[11px] text-muted-foreground">Pague e envie o comprovante</span></button><button type="button" className="payment-option" data-active={method === 'carteira'} disabled={!canWallet} onClick={() => setMethod('carteira')}><strong className="text-sm">Saldo da carteira</strong><span className="text-[11px] text-muted-foreground">{canWallet ? `Disponível: ${money(balanceCents)}` : `Saldo ${money(balanceCents)} — recarregue`}</span></button></div>{!canWallet && <Link to="/carteira" className="text-[11px] text-primary underline">Recarregar carteira</Link>}</div><label className="checkbox-label"><input type="checkbox" name="authorized" required/><span>{isDevice ? 'Confirmo que o aparelho é meu ou tenho autorização do proprietário para solicitar este serviço.' : 'Confirmo que os dados informados estão corretos e que uso a ferramenta de forma legítima.'}</span></label>{error && <p role="alert" className="form-error">{error}</p>}<Button type="submit" size="lg" disabled={busy || live === 'inactive'}>{busy ? 'Gerando pedido…' : method === 'carteira' ? `Pagar ${money(service.price_cents)} com saldo` : 'Continuar para o PIX'}<ArrowRight/></Button><div className="flex items-center justify-center gap-2 text-[10px] text-muted-foreground"><ShieldCheck size={13}/>Saldo: envio automático · PIX: após conferência</div></form>}</DialogContent></Dialog>;
}
