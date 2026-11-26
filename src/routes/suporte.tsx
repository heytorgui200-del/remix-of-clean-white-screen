import { createFileRoute } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { MessageCircle, Send, ArrowUpRight, Headphones } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeading, FAQ, SectionHeading } from '@/components/store/shared';
import { pageHead, whatsappUrl, telegramUrl } from '@/lib/store';
import { catalogQuery } from '@/lib/store.queries';
export const Route = createFileRoute('/suporte')({ head: () => pageHead('Suporte e perguntas frequentes', 'Fale com a equipe QuebrouFRP, tire dúvidas sobre serviços, pagamento PIX e acompanhamento dos seus pedidos.'), component: Support });
function Support() {
  const { data: { settings } } = useSuspenseQuery(catalogQuery);
  const whatsapp = whatsappUrl(settings.whatsapp, 'Olá! Preciso de ajuda com um serviço da QuebrouFRP.'); const telegram = telegramUrl(settings.telegram);
  return <><PageHeading title="Conte com a gente." description="Dúvidas antes de comprar ou sobre um pedido? Escolha o canal de atendimento e fale com nossa equipe." eyebrow="Central de suporte"/><section className="site-container page-section"><div className="contact-grid">{[{ title: 'WhatsApp', icon: MessageCircle, text: 'Tire dúvidas e envie o comprovante junto com o código do pedido.', href: whatsapp, label: 'Conversar no WhatsApp' }, { title: 'Telegram', icon: Send, text: 'Fale com a equipe para consultar compatibilidade e acompanhar seu atendimento.', href: telegram, label: 'Conversar no Telegram' }].map(c => <article className="contact-item" key={c.title}><c.icon/><h2>{c.title}</h2><p>{c.text}</p>{c.href ? <Button asChild variant="purchase"><a href={c.href} target="_blank" rel="noopener noreferrer">{c.label}<ArrowUpRight/></a></Button> : <><Button variant="outline" disabled>{c.title} em configuração</Button><p className="mt-3 mb-0 text-[10px]">O contato será disponibilizado em breve.</p></>}</article>)}</div><div className="info-note mt-6 flex gap-3 items-start"><Headphones size={18} className="shrink-0 mt-0.5"/><span>Já tem um pedido? Informe o código que começa com QFRP para facilitar a identificação. Você também pode enviar o comprovante diretamente pela sua conta.</span></div></section><section className="process-band"><div className="site-container page-section"><SectionHeading eyebrow="Respostas rápidas" title="Antes de chamar, dá uma olhada." description="As dúvidas mais comuns dos nossos clientes."/><FAQ/></div></section></>;
}
