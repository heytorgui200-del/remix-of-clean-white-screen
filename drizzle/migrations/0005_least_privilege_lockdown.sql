-- 1) Tudo negado por padrão para visitantes e clientes
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;

-- 2) Liberar só o necessário para usuários logados (RLS decide as linhas)
GRANT SELECT ON public.profiles, public.wallets, public.wallet_transactions, public.wallet_topups,
  public.orders, public.pix_charges, public.user_roles TO authenticated;
GRANT UPDATE (display_name) ON public.profiles TO authenticated;
-- Somente admin (políticas abaixo/existentes exigem has_role admin)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.services, public.categories TO authenticated;
GRANT SELECT, UPDATE ON public.store_settings TO authenticated;
GRANT UPDATE ON public.orders TO authenticated;
GRANT SELECT ON public.sync_runs, public.admin_audit_log TO authenticated;

-- 3) Catálogo, categorias e configurações: leitura só do admin; a loja lê pelo servidor e remove custo/margem
DROP POLICY IF EXISTS "Public reads active services" ON public.services;
CREATE POLICY "Admin reads services" ON public.services FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "Public reads categories" ON public.categories;
DROP POLICY IF EXISTS "Public reads settings" ON public.store_settings;
CREATE POLICY "Admin reads settings" ON public.store_settings FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 4) Funções: ninguém executa por padrão; libera só as RPCs que validam quem chama
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role), public.is_admin_or_service(),
  public.place_order_v2(uuid, jsonb, text, boolean, text), public.request_topup(integer),
  public.submit_receipt(uuid, text), public.submit_topup_receipt(uuid, text),
  public.admin_adjust_balance(uuid, integer, text), public.admin_list_customers(), public.admin_recalc_prices(),
  public.admin_set_blocked(uuid, boolean), public.admin_sync_services(jsonb, text), public.admin_wallet_total(),
  public.log_admin_action(text, jsonb), public.refund_order(uuid, text), public.review_topup(uuid, boolean, text)
  TO authenticated;

-- 5) Storage: sem leitura/listagem pública das imagens (os links assinados continuam valendo)
DROP POLICY IF EXISTS "Public reads service images" ON storage.objects;