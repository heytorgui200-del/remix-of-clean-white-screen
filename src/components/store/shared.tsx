import { Link } from '@tanstack/react-router';
import { ArrowRight, ChevronRight, MousePointer2, QrCode, PackageCheck, Plus, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function PageHeading({ title, description, eyebrow }: { title: string; description: string; eyebrow?: string }) {
  return <section className="page-heading"><div className="site-container"><div className="breadcrumb"><Link to="/">Serviços</Link><ChevronRight size={12}/><span>{title}</span></div>{eyebrow && <div className="eyebrow mb-3">{eyebrow}</div>}<h1>{title}</h1><p>{description}</p></div></section>;
}
export function SectionHeading({ eyebrow, title, description, link = false }: { eyebrow: string; title: string; description: string; link?: boolean }) {
  return <div className="section-heading"><div><div className="eyebrow">{eyebrow}</div><h2>{title}</h2><p>{description}</p></div>{link && <Button variant="link" asChild className="section-link"><Link to="/">Ver todos os serviços<ArrowRight size={14}/></Link></Button>}</div>;
}
export function HowSteps() {
  const steps = [{ icon: MousePointer2, title: 'Escolha seu serviço', text: 'Encontre o serviço ideal e confira a compatibilidade e os dados solicitados.' }, { icon: QrCode, title: 'Recarregue e pague com saldo', text: 'Adicione saldo via PIX: ele entra sozinho em segundos. Depois pague o serviço com o saldo.' }, { icon: PackageCheck, title: 'Receba e acompanhe', text: 'Abra Meus pedidos para acompanhar o atendimento e receber seu resultado ou acesso.' }];
  return <div className="steps">{steps.map((step, i) => <article key={step.title}><div className="step-number">0{i + 1}</div><step.icon className="step-icon" size={27}/><h3>{step.title}</h3><p>{step.text}</p></article>)}</div>;
}
export const faqs = [
  { q: 'Como faço um pedido?', a: 'Entre na sua conta, escolha o serviço, informe os dados solicitados e pague com o saldo da carteira. Acompanhe a entrega em Meus pedidos.' },
  { q: 'Como funciona o pagamento via PIX?', a: 'O PIX serve para adicionar saldo à carteira. Gere o QR Code na carteira e pague: o saldo entra automaticamente, sem enviar comprovante. Cada recarga e compra fica registrada na sua conta com o número. No modo de demonstração, não faça transferências.' },
  { q: 'Qual é o prazo de entrega?', a: 'Cada serviço possui um prazo próprio, informado no catálogo e no pedido. O prazo começa após a confirmação do pagamento e a validação dos dados enviados. Incompatibilidades ou informações incompletas podem exigir atendimento.' },
  { q: 'Quais aparelhos podem ser atendidos?', a: 'A disponibilidade depende da marca, do modelo e da versão do sistema. Todos os serviços exigem propriedade legítima ou autorização do proprietário. Não atendemos aparelhos de origem ilícita e não realizamos alteração de IMEI.' },
  { q: 'Onde acompanho meu pedido?', a: 'Acesse Minha conta para consultar o histórico. Abra o pedido para ver o status atualizado, os dados enviados e as mensagens da equipe. Você também pode solicitar uma atualização ao suporte.' },
  { q: 'O que acontece se o serviço não for compatível?', a: 'Entre em contato com o suporte e informe o código do pedido. A equipe avaliará o caso, explicará as alternativas e orientará sobre cancelamento e eventual devolução antes da execução.' },
];
export function FAQ({ limit }: { limit?: number }) {
  return <div className="faq-list">{faqs.slice(0, limit).map(item => <details key={item.q}><summary>{item.q}<Plus size={16}/></summary><p>{item.a}</p></details>)}</div>;
}
export function AuthorizationNote() { return <div className="info-note flex items-start gap-3"><ShieldCheck size={18} className="mt-0.5 shrink-0"/><span>Serviços exclusivos para aparelhos próprios ou com autorização do proprietário. A compatibilidade será verificada pela equipe.</span></div>; }
