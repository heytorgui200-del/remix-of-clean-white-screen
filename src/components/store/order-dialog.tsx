import React, { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { ShoppingBag, ArrowRight, ShieldCheck, KeyRound, MonitorSmartphone, ScanLine, Download } from 'lucide-react';
import { checkoutMode, rentalHours, isValidImei, toolInstaller } from '@/lib/checkout-mode';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useAuth } from './auth-provider';
import { serviceTypes } from '@/lib/gsm-mapping';
import { profileOf } from '@/lib/catalog-guide';
import { money, orderSchema, serviceFields, type Service } from '@/lib/store';
import { ServiceThumb } from './service-thumb';
import { placeOrder, checkServiceLive } from '@/lib/store.functions';
import { useQueryClient } from '@tanstack/react-query';
import { PixCharge } from './pix-charge';
import { missingTopupCents } from '@/lib/wallet-rules';

export function OrderDialog({ service, open, onOpenChange }: { service: Service; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { user, ready, balanceCents, refreshWallet } = useAuth();
  const [method] = useState<'pix' | 'carteira'>('carteira');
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
  const mode = checkoutMode(service);
  const installer = mode === 'aluguel' ? toolInstaller(`${service.title} ${service.original_title ?? ''}`) : null;
  const [imeiNote, setImeiNote] = useState<'' | 'ok' | 'bad'>('');
  const [ready3, setReady3] = useState([false, false, false]);
  const remoteReady = mode !== 'remoto' || ready3.every(Boolean);
  const checkLive = useServerFn(checkServiceLive);
  const [live, setLive] = useState<'checking' | 'ok' | 'inactive' | 'changed' | 'unknown'>('checking');
  useEffect(() => { if (!open) return; let on = true; setLive('checking'); checkLive({ data: { serviceId: service.id } }).then(r => { if (on) setLive(r.status); }).catch(() => { if (on) setLive('unknown'); }); return () => { on = false; }; }, [open, service.id, checkLive]);
  const formRef = React.useRef<HTMLFormElement>(null);
  const [autoBuy, setAutoBuy] = useState(false);
  const onPaid = React.useCallback(async () => { setAutoBuy(true); await queryClient.invalidateQueries({ queryKey: ['my-wallet'] }); await refreshWallet(); }, [queryClient, refreshWallet]);
  // Depois que o PIX cai, o pedido segue sozinho com os dados já preenchidos.
  useEffect(() => { if (autoBuy && canWallet && !busy) { setAutoBuy(false); formRef.current?.requestSubmit(); } }, [autoBuy, canWallet, busy]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    const form = new FormData(event.currentTarget);
    const fields = Object.fromEntries(serviceFields(service).map(f => [f.key, String(form.get(`f:${f.key}`) ?? '').trim()]).filter(([, v]) => v));
    const parsed = orderSchema.safeParse({ serviceId: service.id, fields, notes: mode === 'remoto' ? `ID remoto: ${String(form.get('remoteId') ?? '').trim()} | WhatsApp: ${String(form.get('whatsapp') ?? '').trim()}${form.get('notes') ? ` | ${form.get('notes')}` : ''}` : (form.get('notes') || ''), authorized: form.get('authorized') === 'on', paymentMethod: method });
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
  const hrs = rentalHours(service.title);
  const ModeIcon = mode === 'aluguel' ? KeyRound : mode === 'remoto' ? MonitorSmartphone : ScanLine;
  const modeLabel = mode === 'aluguel' ? (hrs ? `${hrs}h de acesso` : 'Chave digital') : mode === 'remoto' ? 'Remoto via PC' : 'Direto no servidor';
  const profile = profileOf(service);
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="dialog-scroll sheet max-sm:left-0 max-sm:right-0 max-sm:top-auto max-sm:bottom-0 max-sm:translate-x-0 max-sm:translate-y-0 max-sm:max-w-none max-sm:rounded-b-none max-sm:data-[state=open]:zoom-in-100 max-sm:data-[state=closed]:zoom-out-100 max-sm:data-[state=open]:slide-in-from-bottom max-sm:data-[state=closed]:slide-out-to-bottom">
    <div className="sheet-grip" aria-hidden="true"/>
    <DialogHeader className="text-left">
      <div className="sheet-hero"><span className="sheet-thumb sheet-thumb-lg" aria-hidden><ServiceThumb service={service} /></span><div className="min-w-0"><DialogTitle className="sheet-title">{service.title}</DialogTitle><DialogDescription className="sheet-meta"><ModeIcon size={12}/>{modeLabel} · {service.delivery_time}</DialogDescription><strong className="sheet-price-big">{money(service.price_cents)}</strong></div></div>
    </DialogHeader>
    {installer && <a href={installer.url} target="_blank" rel="noopener noreferrer" className="station-link"><Download size={13}/>Baixar {installer.name} (site oficial)</a>}
    {service.glow && <p className="sheet-warn">⚠ Nome do fornecedor pouco claro. Tire a dúvida com o suporte antes de pagar.</p>}
    {live === 'inactive' && <p className="sheet-warn">⚠ O fornecedor pausou este serviço agora.</p>}
    {!user && <details className="sheet-details"><summary>Mais detalhes</summary><div className="sheet-details-body"><p>{receives}</p>{profile && <><strong>O que faz</strong><p>{profile.what}</p><strong>Antes de comprar, confirme</strong><p>{profile.check}</p></>}<ul>{isDevice && service.service_type !== 'outros' && <li>Tipo: <b>{serviceTypes[service.service_type] ?? 'Outros'}</b></li>}{isDevice && service.region !== 'Global' && <li>Região: <b>{service.region}</b>{service.region !== 'Brasil' ? ' — confirme a região/operadora' : ''}</li>}<li>Você informa: <b>{serviceFields(service).map(f => f.label).join(', ')}</b></li></ul>{service.original_title && service.original_title !== service.title && <p className="text-muted-foreground">Nome técnico: {service.original_title}</p>}<p className="text-muted-foreground">Em dúvida? Fale com o suporte antes de pagar.</p></div></details>}
    {!ready ? <p className="text-sm text-muted-foreground">Carregando sua conta…</p> : !user ? <Button asChild size="lg" className="w-full"><Link to="/auth" search={{ service: service.id }}>Entrar para comprar<ArrowRight/></Link></Button> : <form ref={formRef} onSubmit={submit} className="form-stack">
      {serviceFields(service).map((f, i) => <div className="form-field" key={f.key}><label htmlFor={`f-${i}`}>{f.label}{!f.required && <span className="text-muted-foreground font-normal"> (opcional)</span>}</label><input id={`f-${i}`} name={`f:${f.key}`} required={f.required} maxLength={300} {...(f.pattern ? { pattern: f.pattern.replace(/^\^|\$$/g, '') } : {})} autoComplete="off" {...(f.pattern?.includes('15') ? { inputMode: 'numeric' as const, className: 'sheet-imei', onChange: (e: React.ChangeEvent<HTMLInputElement>) => { const v = e.target.value.replace(/\D/g, ''); setImeiNote(v.length < 15 ? '' : isValidImei(v) ? 'ok' : 'bad'); } } : {})} />{f.pattern?.includes('15') && imeiNote && <span className={imeiNote === 'ok' ? 'imei-ok' : 'imei-bad'} role="status">{imeiNote === 'ok' ? '✓ IMEI válido' : '⚠ Dígito verificador errado. Confira com *#06#.'}</span>}</div>)}
      {mode === 'remoto' && <><fieldset className="remote-check"><legend>Antes de pagar, confirme</legend>{['PC Windows ligado e pronto', 'Aparelho conectado em cabo de boa qualidade', 'UltraViewer ou USB Redirector aberto'].map((label, i) => <label key={label} className="checkbox-label"><input type="checkbox" checked={ready3[i]} onChange={e => setReady3(r => r.map((v, j) => j === i ? e.target.checked : v))}/><span>{label}</span></label>)}</fieldset><div className="sheet-row"><div className="form-field"><label htmlFor="remoteId">ID do acesso remoto</label><input id="remoteId" name="remoteId" required maxLength={60} autoComplete="off"/></div><div className="form-field"><label htmlFor="whatsapp">WhatsApp</label><input id="whatsapp" name="whatsapp" required maxLength={30} inputMode="tel" autoComplete="tel"/></div></div></>}
      <details className="sheet-details"><summary>Mais detalhes</summary><div className="sheet-details-body"><p>{receives}</p>{profile && <><strong>O que faz</strong><p>{profile.what}</p><strong>Antes de comprar, confirme</strong><p>{profile.check}</p></>}<ul>{isDevice && service.service_type !== 'outros' && <li>Tipo: <b>{serviceTypes[service.service_type] ?? 'Outros'}</b></li>}{isDevice && service.region !== 'Global' && <li>Região: <b>{service.region}</b>{service.region !== 'Brasil' ? ' — confirme a região/operadora' : ''}</li>}<li>Você informa: <b>{serviceFields(service).map(f => f.label).join(', ')}</b></li></ul>{service.original_title && service.original_title !== service.title && <p className="text-muted-foreground">Nome técnico: {service.original_title}</p>}<p className="text-muted-foreground">Em dúvida? Fale com o suporte antes de pagar.</p></div><textarea id="notes" name="notes" aria-label="Observações" rows={2} maxLength={1500} className="mt-2 w-full" placeholder={isDevice ? 'Versão do sistema ou detalhes do aparelho' : 'Alguma informação extra'}/></details>
      <label className="checkbox-label sheet-consent"><input type="checkbox" name="authorized" required/><span>{isDevice ? 'Declaro que tenho 18 anos ou mais, que o aparelho é meu ou tenho autorização/ordem de serviço do proprietário, e que ele não tem queixa de roubo, furto ou bloqueio judicial.' : 'Declaro ter 18 anos ou mais, que os dados estão corretos e que uso a ferramenta de forma legítima.'} Li e aceito os <Link to="/termos" target="_blank" className="underline">Termos</Link>.</span></label>
      {error && <p role="alert" className="form-error">{error}</p>}
      {canWallet ? <Button type="submit" size="lg" className="w-full sheet-cta" disabled={busy || live === 'inactive' || !remoteReady || imeiNote === 'bad'}>{busy ? 'Gerando pedido…' : !remoteReady ? 'Confirme os 3 itens acima' : mode === 'aluguel' ? `Liberar acesso · ${money(service.price_cents)}` : `Pagar ${money(service.price_cents)}`}<ArrowRight/></Button> : <div className="pix-inline"><p className="pix-inline-note">Faltam {money(service.price_cents - balanceCents)}. Pague por PIX aqui mesmo: assim que cair, o pedido sai sozinho.</p><PixCharge amountCents={missingTopupCents(service.price_cents, balanceCents)} label={`Adicionar ${money(missingTopupCents(service.price_cents, balanceCents))} via PIX`} onPaid={onPaid} /></div>}
      <div className="sheet-foot"><ShieldCheck size={13}/>Saldo {money(balanceCents)}{canWallet ? ` · sobra ${money(balanceCents - service.price_cents)}` : ''}</div>
    </form>}
  </DialogContent></Dialog>;
}
