import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Loader2, QrCode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createPixCharge, getPixCharge } from '@/lib/pix.functions';
import { money } from '@/lib/store';
import { CopyValue } from './copy-value';

type Charge = Awaited<ReturnType<typeof createPixCharge>>;

/** Gera o PIX automático e acompanha até o saldo cair. */
export function PixCharge({ amountCents, bonusCents = 0, label, onPaid }: { amountCents: number; bonusCents?: number; label?: string; onPaid: () => void | Promise<void> }) {
  const create = useServerFn(createPixCharge);
  const read = useServerFn(getPixCharge);
  const [charge, setCharge] = useState<Charge | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const done = useRef(false);
  const poll = useQuery({
    queryKey: ['pix-charge', charge?.id],
    queryFn: () => read({ data: { id: charge!.id } }),
    enabled: !!charge && !charge.paid,
    refetchInterval: q => (q.state.data?.paid || (q.state.data && q.state.data.status !== 'pendente') ? false : 3000),
  });
  const current = poll.data ?? charge;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { if (!current?.expiresAt || current.paid) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [current?.expiresAt, current?.paid]);
  const left = current?.expiresAt ? Math.max(0, new Date(current.expiresAt).getTime() - now) : null;
  const expired = left === 0;
  useEffect(() => { if (current?.paid && !done.current) { done.current = true; void onPaid(); } }, [current?.paid, onPaid]);

  async function start() {
    setError(''); setBusy(true);
    try { setCharge(await create({ data: { amountCents } })); }
    catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível gerar o PIX.'); }
    finally { setBusy(false); }
  }

  if (!current) return <div className="pix-box">
    {error && <p role="alert" className="form-error m-0">{error}</p>}
    <Button type="button" size="lg" className="w-full sheet-cta" disabled={busy} onClick={() => void start()}>{busy ? <Loader2 className="animate-spin" /> : <QrCode />}{busy ? 'Gerando PIX…' : label ?? `Gerar PIX de ${money(amountCents)}`}</Button>
    {bonusCents > 0 && <p className="pix-bonus">+ {money(bonusCents)} de bônus nesta recarga</p>}
  </div>;

  if (current.paid) return <div className="pix-box pix-paid" role="status"><CheckCircle2 size={40} className="pix-paid-icon" /><strong>Pagamento confirmado</strong><span>{money(current.amountCents + current.bonusCents)} na sua carteira.</span></div>;
  if (current.status !== 'pendente' || expired) return <div className="pix-box"><p className="form-error m-0">Este PIX {current.status === 'cancelado' ? 'foi cancelado' : 'expirou'}.</p><Button type="button" size="lg" className="w-full sheet-cta" disabled={busy} onClick={() => { done.current = false; void start(); }}>{busy ? <Loader2 className="animate-spin" /> : <QrCode />}Gerar novo PIX</Button></div>;

  return <div className="pix-box">
    <div className="pix-head"><strong>Pague {money(current.amountCents)}</strong>{current.bonusCents > 0 && <span className="pix-bonus">+ {money(current.bonusCents)} bônus</span>}</div>
    {current.qr && <img src={current.qr} alt="QR Code PIX" width={232} height={232} className="pix-qr" />}
    {left !== null && <p className="pix-timer" aria-live="off">Válido por {String(Math.floor(left / 60000)).padStart(2, '0')}:{String(Math.floor(left / 1000) % 60).padStart(2, '0')}</p>}
    <code className="pix-code">{current.brCode}</code>
    <CopyValue value={current.brCode} label="Copiar código PIX" />
    <p className="pix-wait" role="status"><Loader2 size={14} className="animate-spin" />Aguardando pagamento. O saldo cai sozinho em segundos.</p>
  </div>;
}
