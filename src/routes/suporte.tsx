import { createFileRoute, Link } from '@tanstack/react-router';
import { Headphones } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeading, FAQ, SectionHeading } from '@/components/store/shared';
import { pageHead } from '@/lib/store';
import { useAuth } from '@/components/store/auth-provider';
import { SupportTickets } from '@/components/store/support-tickets';
export const Route = createFileRoute('/suporte')({ head: () => pageHead('Suporte e perguntas frequentes', 'Fale com a equipe QuebrouFRP, tire dúvidas sobre serviços, pagamento PIX e acompanhamento dos seus pedidos.'), component: Support });
function Support() {
  const { user } = useAuth();
  return <><PageHeading title="Conte com a gente." description="Abra um chamado e responderemos aqui mesmo no site." eyebrow="Central de suporte"/><section className="site-container page-section">{user ? <SupportTickets /> : <div className="empty-state"><Headphones /><h2>Entre para abrir um chamado</h2><p>Os chamados ficam salvos na sua conta, junto com as respostas.</p><Button asChild><Link to="/auth">Entrar</Link></Button></div>}<div className="info-note mt-6 flex gap-3 items-start"><Headphones size={18} className="shrink-0 mt-0.5"/><span>Já tem um pedido? Informe o código que começa com QFRP para facilitar a identificação.</span></div></section><section className="process-band"><div className="site-container page-section"><SectionHeading eyebrow="Respostas rápidas" title="Antes de chamar, dá uma olhada." description="As dúvidas mais comuns dos nossos clientes."/><FAQ/></div></section></>;
}
