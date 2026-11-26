import { useState } from 'react';
import { Smartphone, KeyRound, SearchCheck, UnlockKeyhole, Clock3, ArrowUpRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { money, type Service } from '@/lib/store';
import { OrderDialog } from './order-dialog';
export function ServiceCard({ service }: { service: Service }) {
  const [open, setOpen] = useState(false);
  const Icon = service.category === 'Licenças' ? KeyRound : service.category === 'Consultas' ? SearchCheck : service.category === 'Desbloqueio' ? UnlockKeyhole : Smartphone;
  return <article className="service-card"><div className="service-card-top"><div className={`service-icon ${service.brand === 'Motorola' || service.category === 'Consultas' ? 'blue' : ''}`}><Icon size={23}/></div><span className="category-label">{service.category}</span></div><h3>{service.title}</h3><p>{service.description}</p><div className="delivery-line"><Clock3 size={12}/>{service.delivery_time}</div><div className="service-card-bottom"><div><div className="price-label">Valor do serviço</div><div className="price">{money(service.price_cents)}</div></div><Button variant="purchase" size="sm" onClick={() => setOpen(true)}>Comprar<ArrowUpRight size={13}/></Button></div><OrderDialog service={service} open={open} onOpenChange={setOpen}/></article>;
}
