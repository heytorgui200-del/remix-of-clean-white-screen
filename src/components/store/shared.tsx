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
  const steps = [{ icon: MousePointer2, title: 'Escolha seu serviço', text: 'Encontre o serviço ideal, confira a compatibilidade e preencha os dados do seu pedido.' }, { icon: QrCode, title: 'Pague com PIX', text: 'Use a chave indicada no pedido e envie o comprovante junto com o código para conferência.' }, { icon: PackageCheck, title: 'Receba e acompanhe', text: 'Após a confirmação, acompanhe o andamento e receba o resultado na sua conta.' }];
  return <div className="steps">{steps.map((step, i) => <article key={step.title}><div className="step-number">0{i + 1}</div><step.icon className="step-icon" size={27}/><h3>{step.title}</h3><p>{step.text}</p></article>)}</div>;
}
export const faqs = [
  { q: 'Como faço um pedido?', a: 'Escolha o serviço na loja, informe o modelo ou usuário solicitado e adicione as observações. Entre na sua conta para gerar um pedido e receber seu código e as instruções de pagamento.' },
  { q: 'Como funciona o pagamento via PIX?', a: 'O pagamento é manual. Confira a chave e o nome do favorecido no pedido. Depois, anexe o comprovante na página do pedido ou envie pelo suporte com o código. O comprovante será analisado antes do início do serviço. No modo de demonstração, não faça transferências.' },
  { q: 'Qual é o prazo de entrega?', a: 'Cada serviço possui um prazo próprio, informado no catálogo e no pedido. O prazo começa após a confirmação do pagamento e a validação dos dados enviados. Incompatibilidades ou informações incompletas podem exigir atendimento.' },
  { q: 'Quais aparelhos podem ser atendidos?', a: 'A disponibilidade depende da marca, do modelo e da versão do sistema. Todos os serviços exigem propriedade legítima ou autorização do proprietário. Não atendemos aparelhos de origem ilícita e não realizamos alteração de IMEI.' },
  { q: 'Onde acompanho meu pedido?', a: 'Acesse Minha conta para consultar o histórico. Abra o pedido para ver o status atualizado, os dados enviados e as mensagens da equipe. Você também pode solicitar uma atualização ao suporte.' },
  { q: 'O que acontece se o serviço não for compatível?', a: 'Entre em contato com o suporte e informe o código do pedido. A equipe avaliará o caso, explicará as alternativas e orientará sobre cancelamento e eventual devolução antes da execução.' },
];
export function FAQ({ limit }: { limit?: number }) {
  return <div className="faq-list">{faqs.slice(0, limit).map(item => <details key={item.q}><summary>{item.q}<Plus size={16}/></summary><p>{item.a}</p></details>)}</div>;
}
export function AuthorizationNote() { return <div className="info-note flex items-start gap-3"><ShieldCheck size={18} className="mt-0.5 shrink-0"/><span>Serviços exclusivos para aparelhos próprios ou com autorização do proprietário. A compatibilidade será verificada pela equipe.</span></div>; }
