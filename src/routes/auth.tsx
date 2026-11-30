import { useEffect, useState, type FormEvent } from 'react';
import { createFileRoute, useNavigate, Link } from '@tanstack/react-router';
import { Mail, Lock, UserRound, ArrowRight, ArrowLeft, Chrome } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { lovable } from '@/integrations/lovable';
import { useAuth } from '@/components/store/auth-provider';
import { Brand } from '@/components/store/shell';
import { pageHead } from '@/lib/store';
import { safeReturnPath } from '@/lib/navigation';

type AuthSearch = { redirect?: string; service?: string };
type Busy = '' | 'email' | 'google';

// Voltar para onde o cliente estava: /auth?redirect=... vem do bloqueio de área privada,
// /auth?service=... vem do botão "Entrar para continuar" dentro do pedido.
export const Route = createFileRoute('/auth')({
  validateSearch: (input: Record<string, unknown>): AuthSearch => {
    const redirect = safeReturnPath(input['redirect']);
    return { ...(redirect ? { redirect } : {}), ...(typeof input['service'] === 'string' ? { service: input['service'] } : {}) };
  },
  head: () => pageHead('Entrar ou criar conta', 'Acesse sua conta QuebrouFRP para acompanhar pedidos, enviar comprovantes e falar com o suporte.'),
  component: Auth,
});

function Auth() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { user, ready } = useAuth();
  const [mode, setMode] = useState<'entrar' | 'criar'>('entrar');
  const [busy, setBusy] = useState<Busy>('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function go() {
    if (search.service) { void navigate({ to: '/', search: { service: search.service } }); return; }
    if (search.redirect) { window.location.assign(search.redirect); return; }
    try { const saved = safeReturnPath(sessionStorage.getItem('qfrp-auth-return')); sessionStorage.removeItem('qfrp-auth-return'); if (saved) { window.location.assign(saved); return; } } catch { /* Storage is optional. */ }
    void navigate({ to: '/minha-conta' });
  }

  // Quem chega aqui logado segue direto para o destino de origem.
  useEffect(() => { if (ready && user) go(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [ready, user]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice(''); setBusy('email');
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '');
    const password = String(form.get('password') ?? '');
    const displayName = String(form.get('display_name') ?? '');
    try {
      if (mode === 'criar') {
        const { data, error: created } = await supabase.auth.signUp({ email, password, options: { data: { display_name: displayName, legal_accepted_at: new Date().toISOString(), adult_declared: true } } });
        if (created) throw created;
        if (!data.session) { setNotice('Conta criada. Confirme o e-mail que enviamos e entre com a mesma senha.'); setMode('entrar'); return; }
      } else {
        const { error: signed } = await supabase.auth.signInWithPassword({ email, password });
        if (signed) throw signed;
      }
      go();
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível continuar. Confira os dados.'); }
    finally { setBusy(''); }
  }

  async function oauth(provider: 'google') {
    setError(''); setNotice(''); setBusy(provider);
    try {
      const destination = search.service ? `/?service=${encodeURIComponent(search.service)}` : safeReturnPath(search.redirect);
      try { if (destination) sessionStorage.setItem('qfrp-auth-return', destination); else sessionStorage.removeItem('qfrp-auth-return'); } catch { /* Storage is optional. */ }
      const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: `${window.location.origin}/auth` });
      if (result.error) throw result.error;
      if (!result.redirected) go();
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível entrar com esse provedor.'); setBusy(''); }
  }

  return <div className="auth-min">
    <Button variant="link" className="back-link" asChild><Link to="/"><ArrowLeft />Voltar à loja</Link></Button>
    <div className="auth-card">
      <Brand />
      <h1>{mode === 'criar' ? 'Crie sua conta' : 'Bem-vindo de volta'}</h1>
      <div className="auth-switch" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'entrar'} onClick={() => { setMode('entrar'); setError(''); setNotice(''); }}>Entrar</button>
        <button type="button" role="tab" aria-selected={mode === 'criar'} onClick={() => { setMode('criar'); setError(''); setNotice(''); }}>Criar conta</button>
      </div>
      <Button variant="outline" size="lg" className="w-full" disabled={busy !== ''} onClick={() => void oauth('google')}><Chrome />{busy === 'google' ? 'Abrindo o Google…' : 'Continuar com Google'}</Button>
      <div className="auth-divider">ou com seu e-mail</div>

      <form onSubmit={submit} className="form-stack">
        {mode === 'criar' && <div className="form-field"><label htmlFor="display_name">Como devemos te chamar?</label><div className="relative"><UserRound size={15} className="absolute left-3 top-3.5 text-muted-foreground" /><input id="display_name" name="display_name" maxLength={60} autoComplete="name" placeholder="Seu nome ou apelido" className="pl-10" /></div></div>}
        <div className="form-field"><label htmlFor="email">E-mail</label><div className="relative"><Mail size={15} className="absolute left-3 top-3.5 text-muted-foreground" /><input id="email" name="email" type="email" required autoComplete="email" placeholder="voce@email.com" className="pl-10" /></div></div>
        <div className="form-field"><label htmlFor="password">Senha</label><div className="relative"><Lock size={15} className="absolute left-3 top-3.5 text-muted-foreground" /><input id="password" name="password" type="password" required minLength={6} autoComplete={mode === 'criar' ? 'new-password' : 'current-password'} placeholder="Mínimo de 6 caracteres" className="pl-10" /></div></div>
        {mode === 'criar' && <label className="checkbox-label"><input type="checkbox" name="legal" required/><span>Declaro ter 18 anos ou mais, ser técnico ou proprietário dos aparelhos atendidos, e aceito os <Link to="/termos" target="_blank" className="underline">Termos de Uso</Link> e a <Link to="/privacidade" target="_blank" className="underline">Política de Privacidade</Link>.</span></label>}
        {error && <p role="alert" className="form-error">{error}</p>}
        {notice && <div className="info-note">{notice}</div>}
        <Button type="submit" size="lg" disabled={busy !== ''}>{busy === 'email' ? 'Aguarde…' : mode === 'criar' ? 'Criar minha conta' : 'Entrar na conta'}<ArrowRight /></Button>
        <p className="auth-legal">Ao continuar você concorda com os Termos de Uso e confirma que os aparelhos atendidos são próprios ou têm autorização do proprietário.</p>
      </form>
    </div>
  </div>;
}
