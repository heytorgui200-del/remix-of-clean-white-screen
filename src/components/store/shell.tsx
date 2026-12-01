import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useRouterState, useNavigate, useHydrated } from '@tanstack/react-router';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Smartphone, Search, Wallet, Menu, X, ShieldCheck, LogOut, Zap, Store, Moon, Sun, Package, LifeBuoy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { catalogQuery } from '@/lib/store.queries';
import { money } from '@/lib/store';
import { useAuth } from './auth-provider';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
export function Brand() { return <Link to="/" className="brand" aria-label="QuebrouFRP — Loja"><span className="brand-icon"><Smartphone strokeWidth={2.4} /></span><span>Quebrou<span className="brand-frp">FRP</span></span></Link>; }
const links = [{ to: '/', label: 'Loja', icon: Store }, { to: '/minha-conta', label: 'Meus pedidos' }, { to: '/como-funciona', label: 'Como funciona' }, { to: '/suporte', label: 'Suporte' }] as const;
const faq = [
  ['Como recebo o acesso?', 'Depois do pagamento com saldo, o pedido vai direto ao fornecedor e o resultado aparece na tela do pedido, com botão para copiar.'],
  ['Como coloco saldo?', 'Na Carteira, escolha o valor e pague o PIX. O saldo cai sozinho em segundos.'],
  ['E se o serviço falhar?', 'Se o fornecedor recusar o pedido, o valor volta automaticamente para a sua carteira.'],
] as const;
export function StoreShell({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const [topQuery, setTopQuery] = useState('');
  const pathname = useRouterState({ select: s => s.location.pathname });
  useEffect(() => { setMenu(false); }, [pathname]);
  const auth = useAuth();
  const hydrated = useHydrated();
  const user = hydrated ? auth.user : null;
  const isAdmin = hydrated && auth.isAdmin;
  const displayName = hydrated ? auth.displayName : '';
  const balanceCents = hydrated ? auth.balanceCents : 0;
  const { data: { settings } } = useSuspenseQuery(catalogQuery);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [dark, setDark] = useState(false);
  useEffect(() => { setDark(document.documentElement.classList.contains('dark')); }, []);
  function toggleTheme() { const next = !dark; setDark(next); document.documentElement.classList.toggle('dark', next); try { localStorage.setItem('qfrp-theme', next ? 'dark' : 'light'); } catch { /* sem armazenamento */ } }
  const initials = (displayName || user?.email || 'CL').trim().slice(0, 2).toUpperCase();
  async function logout() { await queryClient.cancelQueries(); queryClient.clear(); await supabase.auth.signOut(); await navigate({ to: '/auth', replace: true }); }
  function submitTopSearch(e: FormEvent) {
    e.preventDefault();
    const clean = topQuery.trim();
    void navigate({ to: '/', search: clean ? { q: clean } : {} });
  }
  return <>
    <header className="pill-header-wrap">
      <div className="site-container">
        <div className="pill-header">
          <Brand />{settings.demo_mode && <span className="test-badge header-test" title="Loja em modo teste: nada é cobrado de verdade">Modo teste</span>}
          <form className="header-search" onSubmit={submitTopSearch} role="search">
            <Search />
            <input value={topQuery} onChange={e => setTopQuery(e.target.value)} placeholder="Buscar serviços, marca..." aria-label="Buscar na loja" />
          </form>
          <nav className="desktop-nav" aria-label="Navegação principal">
            {links.map(link => <Link key={link.to} to={link.to} className={`nav-link ${pathname === link.to ? 'active' : ''}`}>{link.label}</Link>)}
            {isAdmin && <Link to="/admin" className={`nav-link ${pathname === '/admin' ? 'active' : ''}`}>Admin</Link>}
          </nav>
          <div className="header-actions">
            <Button className="theme-button" variant="ghost" size="icon" aria-label={dark ? 'Modo claro' : 'Modo escuro'} title={dark ? 'Modo claro' : 'Modo escuro'} onClick={toggleTheme}>{dark ? <Sun size={18} /> : <Moon size={18} />}</Button>
            <Link to="/carteira" className="wallet-pill" aria-label="Carteira e saldo">
              <Wallet size={15} />
              <span>{money(balanceCents)}</span>
            </Link>
            {user ? <>
              <Link to="/minha-conta" className="avatar-pill" title={displayName || 'Minha conta'}>{initials}</Link>
              <Button className="logout-button" variant="ghost" size="icon" title="Sair da conta" aria-label="Sair da conta" onClick={logout}><LogOut size={18} /></Button>
            </> : <Button size="sm" asChild><Link to="/auth">Entrar</Link></Button>}
            <Button variant="ghost" size="icon" className="mobile-menu-button" aria-label={menu ? 'Fechar menu' : 'Abrir menu'} aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</Button>
          </div>
        </div>
        {menu && <nav className="mobile-nav" aria-label="Menu do celular">
          {links.map(link => <Link key={link.to} to={link.to} onClick={() => setMenu(false)} className={pathname === link.to ? 'active' : ''}>{link.label}</Link>)}
          <Link to="/carteira" onClick={() => setMenu(false)} className={pathname === '/carteira' ? 'active' : ''}>Carteira ({money(balanceCents)})</Link>
          {isAdmin && <Link to="/admin" onClick={() => setMenu(false)} className={pathname === '/admin' ? 'active' : ''}>Administração</Link>}
          <Button className="mobile-theme" variant="ghost" onClick={toggleTheme}>{dark ? <Sun /> : <Moon />}{dark ? 'Modo claro' : 'Modo escuro'}</Button>
          {user && <Button className="mobile-logout" variant="ghost" onClick={() => void logout()}><LogOut />Sair da conta</Button>}
        </nav>}
      </div>
    </header>
    <main>{children}</main>
    <nav className="app-dock" aria-label="Atalhos">
      <Link to="/" search={{}} className={`dock-item ${pathname === '/' ? 'active' : ''}`}><Store size={20} /><span>Início</span></Link>
      <Link to="/minha-conta" className={`dock-item ${pathname === '/minha-conta' || pathname.startsWith('/pedido/') ? 'active' : ''}`}><Package size={20} /><span>Pedidos</span></Link>
      <Link to="/carteira" className={`dock-item ${pathname === '/carteira' ? 'active' : ''}`}><Wallet size={20} /><span>Carteira</span></Link>
      <Link to="/suporte" className={`dock-item ${pathname === '/suporte' ? 'active' : ''}`}><LifeBuoy size={20} /><span>Suporte</span></Link>
    </nav>
    <footer className="site-footer">
      <div className="site-container">
        <div className="footer-main">
          <div><Brand /><p>Aluguel de ferramentas e serviços GSM. Recarregue via PIX e compre com saldo.</p></div>
          <nav className="footer-links" aria-label="Rodapé"><Link to="/">Loja</Link><Link to="/carteira">Carteira</Link><Link to="/como-funciona">Como funciona</Link><Link to="/suporte">Suporte</Link><Link to="/termos">Termos de Uso</Link><Link to="/privacidade">Privacidade</Link>{isAdmin && <Link to="/admin">Administração</Link>}</nav>
        </div>
        <Accordion type="single" collapsible className="footer-faq">
          {faq.map(([q, a], i) => <AccordionItem key={q} value={`f${i}`}><AccordionTrigger>{q}</AccordionTrigger><AccordionContent>{a}</AccordionContent></AccordionItem>)}
        </Accordion>
        <div className="footer-bottom">
          <p>© 2026 QuebrouFRP. Todos os direitos reservados.</p>
          <span className="flex items-center gap-2"><ShieldCheck size={12} />Plataforma para técnicos +18 · proibido aparelho de origem ilícita<span className="mx-1">·</span><Zap size={12} className="text-primary" />PIX e Carteira</span>
        </div>
      </div>
    </footer>
  </>;
}
