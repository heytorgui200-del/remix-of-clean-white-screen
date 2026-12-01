import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useRouterState, useNavigate, useHydrated } from '@tanstack/react-router';
import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Smartphone, Search, Wallet, Menu, X, ShieldCheck, LogOut, Zap, Store, Moon, Sun, Compass, Clock3, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { catalogQuery } from '@/lib/store.queries';
import { money } from '@/lib/store';
import { useAuth } from './auth-provider';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
export function Brand() { return <Link to="/" className="brand" aria-label="QuebrouFRP — Loja"><span className="brand-icon"><Smartphone strokeWidth={2.4} /></span><span>Quebrou<span className="brand-frp">FRP</span></span></Link>; }
const links = [{ to: '/', label: 'Loja', icon: Store }, { to: '/minha-conta', label: 'Meus pedidos' }, { to: '/como-funciona', label: 'Como funciona' }, { to: '/suporte', label: 'Suporte' }] as const;
export function StoreShell({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const [topQuery, setTopQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = useRouterState({ select: s => s.location.pathname });
  const search = useRouterState({ select: s => s.location.search });
  useEffect(() => { setMenu(false); setSearchOpen(false); }, [pathname]);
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
          <Brand />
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
      <Link to="/" search={{}} className={`dock-item ${pathname === '/' && !search.category && !search.modo ? 'active' : ''}`}><Store size={19} /><span>Início</span></Link>
      <Link to="/" search={{ modo: 'facil' }} className={`dock-item ${pathname === '/' && search.modo === 'facil' ? 'active' : ''}`}><Compass size={19} /><span>Assistente</span></Link>
      <Link to="/" search={{ category: 'Aluguel de ferramentas' }} className={`dock-item ${pathname === '/' && search.category === 'Aluguel de ferramentas' ? 'active' : ''}`}><Clock3 size={19} /><span>Aluguéis</span></Link>
      <Button variant="ghost" type="button" className="dock-item" onClick={() => setSearchOpen(true)}><Search size={19} /><span>Buscar</span></Button>
      <Link to="/minha-conta" className={`dock-item ${pathname === '/minha-conta' || pathname.startsWith('/pedido/') ? 'active' : ''}`}><Package size={19} /><span>Pedidos</span></Link>
    </nav>
    <Dialog open={searchOpen} onOpenChange={setSearchOpen}><DialogContent className="dock-search-dialog"><DialogTitle>Buscar serviço</DialogTitle><DialogDescription>Ferramenta, marca ou sigla</DialogDescription><form onSubmit={e => { submitTopSearch(e); setSearchOpen(false); }} role="search"><input value={topQuery} onChange={e => setTopQuery(e.target.value)} placeholder="UnlockTool, FRP, MDM…" aria-label="O que você procura?" /><Button type="submit" size="icon" aria-label="Buscar"><Search /></Button></form></DialogContent></Dialog>
    <footer className="site-footer">
      <div className="site-container">
        <div className="footer-top">
          <div className="footer-brand"><Brand /><p>Aluguel de ferramentas e serviços GSM. Recarregue via PIX e compre com saldo.</p></div>
          <Button asChild variant="outline" size="sm"><Link to="/suporte">Falar com suporte</Link></Button>
        </div>
        <div className="footer-cols">
          <nav aria-label="Loja"><h3>Loja</h3><Link to="/">Início</Link><Link to="/carteira">Carteira</Link><Link to="/como-funciona">Como funciona</Link><Link to="/suporte">Suporte</Link>{isAdmin && <Link to="/admin">Administração</Link>}</nav>
          <nav aria-label="Legal"><h3>Legal</h3><Link to="/termos">Termos de Uso</Link><Link to="/privacidade">Privacidade</Link></nav>
        </div>
        <ul className="footer-badges">
          <li><Zap size={14} />PIX e Carteira</li>
          <li><ShieldCheck size={14} />Para técnicos +18</li>
          <li><Package size={14} />Entrega no site</li>
        </ul>
        <div className="footer-bottom">
          <p>© 2026 QuebrouFRP</p>
          {settings.demo_mode && <span className="footer-demo">Modo teste</span>}
        </div>
      </div>
    </footer>
  </>;
}
