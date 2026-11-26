import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { useRouter } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

type AuthState = { user: User | null; ready: boolean; isAdmin: boolean; displayName: string; balanceCents: number; refreshWallet: () => Promise<void> };
const AuthContext = createContext<AuthState>({ user: null, ready: false, isAdmin: false, displayName: '', balanceCents: 0, refreshWallet: async () => {} });
export const useAuth = () => useContext(AuthContext);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<AuthState, 'refreshWallet'>>({ user: null, ready: false, isAdmin: false, displayName: '', balanceCents: 0 });
  const router = useRouter();
  const queryClient = useQueryClient();
  async function refreshWallet() {
    const { data } = await supabase.auth.getUser();
    if (!data.user) { setState(prev => ({ ...prev, balanceCents: 0 })); return; }
    const wallet = await supabase.from('wallets').select('balance_cents').eq('user_id', data.user.id).maybeSingle();
    setState(prev => ({ ...prev, balanceCents: wallet.data?.balance_cents ?? 0 }));
  }
  useEffect(() => {
    let alive = true;
    async function sync() {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (!user) { if (alive) setState({ user: null, ready: true, isAdmin: false, displayName: '', balanceCents: 0 }); return; }
      const [role, profile, wallet] = await Promise.all([
        supabase.rpc('has_role', { _user_id: user.id, _role: 'admin' }),
        supabase.from('profiles').select('display_name').eq('id', user.id).maybeSingle(),
        supabase.from('wallets').select('balance_cents').eq('user_id', user.id).maybeSingle(),
      ]);
      if (alive) setState({ user, ready: true, isAdmin: role.data === true, displayName: profile.data?.display_name || 'Cliente', balanceCents: wallet.data?.balance_cents ?? 0 });
    }
    void sync();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT' && event !== 'USER_UPDATED') return;
      // Defer authenticated reads until the auth callback releases its internal lock.
      queueMicrotask(() => {
        if (!alive) return;
        if (event === 'SIGNED_OUT') {
          setState({ user: null, ready: true, isAdmin: false, displayName: '', balanceCents: 0 });
          queryClient.clear();
        }
        void sync();
        void router.invalidate();
        if (event !== 'SIGNED_OUT') void queryClient.invalidateQueries();
      });
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, [queryClient, router]);
  return <AuthContext.Provider value={{ ...state, refreshWallet }}>{children}</AuthContext.Provider>;
}
