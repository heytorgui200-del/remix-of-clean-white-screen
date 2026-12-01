import { Check, RotateCcw } from 'lucide-react';

type O = { status: string; refunded?: boolean | null; provider_order_id?: string | null; provider_status?: string | null };

/** Etapa atual do pedido: 0 enviado, 1 processando, 2 entregue. */
export function orderStep(o: O): number {
  if (o.status === 'concluido') return 2;
  if (o.provider_order_id || /processando|aguardando/.test(o.provider_status ?? '')) return 1;
  return 0;
}

export function OrderSteps({ order }: { order: O }) {
  if (order.refunded || order.status === 'cancelado') return <div className="order-steps refunded" role="status"><RotateCcw size={14} />Estornado · valor devolvido à carteira</div>;
  const step = orderStep(order);
  return <ol className="order-steps" aria-label="Andamento do pedido">
    {['Enviado', 'Processando', 'Entregue'].map((label, i) => <li key={label} className={i < step ? 'done' : i === step ? (step === 2 ? 'done' : 'now') : ''} aria-current={i === step ? 'step' : undefined}>
      <span className="step-dot">{i < step || step === 2 ? <Check size={11} /> : null}</span>{label}
    </li>)}
  </ol>;
}
