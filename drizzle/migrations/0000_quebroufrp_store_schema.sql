CREATE TYPE public.app_role AS ENUM ('admin','user');

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
CREATE TABLE public.services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL,
  brand text NOT NULL DEFAULT 'Multimarcas',
  price_cents integer NOT NULL CHECK (price_cents > 0),
  delivery_time text NOT NULL DEFAULT 'Consultar',
  featured boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  provider_service_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.store_settings (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  pix_key text NOT NULL DEFAULT 'CHAVE-PIX-TESTE',
  pix_recipient text NOT NULL DEFAULT 'QuebrouFRP (teste)',
  whatsapp text NOT NULL DEFAULT '',
  telegram text NOT NULL DEFAULT '',
  demo_mode boolean NOT NULL DEFAULT true
);
CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE DEFAULT ('QFRP-' || upper(substr(md5(gen_random_uuid()::text),1,6))),
  user_id uuid NOT NULL,
  service_id uuid NOT NULL REFERENCES public.services(id),
  service_title text NOT NULL,
  price_cents integer NOT NULL,
  delivery_time text NOT NULL DEFAULT '',
  device_info text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'aguardando_pagamento' CHECK (status IN ('aguardando_pagamento','em_analise','em_andamento','concluido','cancelado')),
  payment_method text NOT NULL DEFAULT 'pix',
  is_demo boolean NOT NULL DEFAULT true,
  receipt_path text,
  admin_note text NOT NULL DEFAULT '',
  provider_order_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX orders_user_idx ON public.orders(user_id, created_at DESC);
CREATE TABLE public.wallets (
  user_id uuid PRIMARY KEY,
  balance_cents integer NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.wallet_topups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE DEFAULT ('REC-' || upper(substr(md5(gen_random_uuid()::text),1,6))),
  user_id uuid NOT NULL,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  status text NOT NULL DEFAULT 'aguardando_pagamento' CHECK (status IN ('aguardando_pagamento','em_analise','aprovado','rejeitado')),
  is_demo boolean NOT NULL DEFAULT true,
  receipt_path text,
  admin_note text NOT NULL DEFAULT '',
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount_cents integer NOT NULL,
  kind text NOT NULL,
  description text NOT NULL DEFAULT '',
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  topup_id uuid REFERENCES public.wallet_topups(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.services, public.store_settings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.services, public.store_settings, public.orders, public.profiles, public.user_roles, public.wallets, public.wallet_topups, public.wallet_transactions TO authenticated;
GRANT ALL ON public.services, public.store_settings, public.orders, public.profiles, public.user_roles, public.wallets, public.wallet_topups, public.wallet_transactions TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_topups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE POLICY "Own profile read" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Own profile update" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "Own roles read" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Public reads active services" ON public.services FOR SELECT TO anon, authenticated USING (active OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admin manages services" ON public.services FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Public reads settings" ON public.store_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admin updates settings" ON public.store_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Own or admin orders read" ON public.orders FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Admin updates orders" ON public.orders FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "Own or admin wallet read" ON public.wallets FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Own or admin topups read" ON public.wallet_topups FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "Own or admin transactions read" ON public.wallet_transactions FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, left(coalesce(nullif(trim(NEW.raw_user_meta_data->>'display_name'),''), nullif(trim(NEW.raw_user_meta_data->>'full_name'),''), split_part(NEW.email,'@',1), 'Cliente'), 80))
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'user') ON CONFLICT DO NOTHING;
  INSERT INTO public.wallets (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.submit_receipt(_order_id uuid, _path text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta'; END IF;
  IF split_part(_path,'/',1) <> auth.uid()::text THEN RAISE EXCEPTION 'Comprovante inválido'; END IF;
  UPDATE public.orders SET receipt_path = _path, status = 'em_analise'
  WHERE id = _order_id AND user_id = auth.uid() AND status = 'aguardando_pagamento';
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não pode receber comprovante'; END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.request_topup(_amount_cents integer)
RETURNS public.wallet_topups LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.wallet_topups; demo boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta'; END IF;
  IF _amount_cents IS NULL OR _amount_cents < 500 OR _amount_cents > 1000000 THEN RAISE EXCEPTION 'Valor de recarga inválido'; END IF;
  SELECT demo_mode INTO demo FROM public.store_settings WHERE id = 1;
  INSERT INTO public.wallet_topups (user_id, amount_cents, is_demo) VALUES (auth.uid(), _amount_cents, coalesce(demo,true)) RETURNING * INTO t;
  RETURN t;
END; $$;

CREATE OR REPLACE FUNCTION public.submit_topup_receipt(_topup_id uuid, _path text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta'; END IF;
  IF split_part(_path,'/',1) <> auth.uid()::text THEN RAISE EXCEPTION 'Comprovante inválido'; END IF;
  UPDATE public.wallet_topups SET receipt_path = _path, status = 'em_analise'
  WHERE id = _topup_id AND user_id = auth.uid() AND status = 'aguardando_pagamento';
  IF NOT FOUND THEN RAISE EXCEPTION 'Recarga não pode receber comprovante'; END IF;
END; $$;

CREATE OR REPLACE FUNCTION public.review_topup(_topup_id uuid, _approve boolean, _admin_note text DEFAULT '')
RETURNS public.wallet_topups LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.wallet_topups;
BEGIN
  IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso restrito ao administrador'; END IF;
  SELECT * INTO t FROM public.wallet_topups WHERE id = _topup_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Recarga não encontrada'; END IF;
  IF t.status IN ('aprovado','rejeitado') THEN RAISE EXCEPTION 'Recarga já analisada'; END IF;
  UPDATE public.wallet_topups SET status = CASE WHEN _approve THEN 'aprovado' ELSE 'rejeitado' END,
    admin_note = left(coalesce(_admin_note,''),500), reviewed_at = now() WHERE id = t.id RETURNING * INTO t;
  IF _approve THEN
    INSERT INTO public.wallets (user_id, balance_cents) VALUES (t.user_id, t.amount_cents)
    ON CONFLICT (user_id) DO UPDATE SET balance_cents = public.wallets.balance_cents + EXCLUDED.balance_cents, updated_at = now();
    INSERT INTO public.wallet_transactions (user_id, amount_cents, kind, description, topup_id)
    VALUES (t.user_id, t.amount_cents, 'recarga', 'Recarga ' || t.code, t.id);
  END IF;
  RETURN t;
END; $$;

CREATE POLICY "Owner uploads receipts" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'payment-receipts' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Owner or admin reads receipts" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'payment-receipts' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_role(auth.uid(),'admin')));

INSERT INTO public.store_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

INSERT INTO public.services (title, description, category, brand, price_cents, delivery_time, featured)
SELECT * FROM (VALUES
 ('Remoção FRP Samsung','Remoção da conta Google em aparelhos Samsung.','FRP','Samsung',3500,'5 a 30 min',true),
 ('Remoção FRP Motorola','Remoção da conta Google em aparelhos Motorola.','FRP','Motorola',3000,'10 a 40 min',true),
 ('Remoção FRP Xiaomi','Remoção da conta Google em Xiaomi/Redmi/Poco.','FRP','Xiaomi',4000,'10 a 60 min',false),
 ('Remoção FRP LG','Remoção da conta Google em aparelhos LG.','FRP','LG',2500,'10 a 30 min',false),
 ('Remoção FRP Realme','Remoção da conta Google em Realme/Oppo.','FRP','Realme',4500,'30 a 90 min',false),
 ('Remoção FRP Multimarcas','Atendimento FRP para outras marcas.','FRP','Multimarcas',3000,'30 a 120 min',false),
 ('Desbloqueio de rede Samsung','Liberação de operadora Samsung.','Desbloqueio','Samsung',6000,'1 a 24 h',true),
 ('Desbloqueio de rede Motorola','Liberação de operadora Motorola.','Desbloqueio','Motorola',5000,'1 a 24 h',false),
 ('Desbloqueio Mi Account','Remoção de conta Mi em Xiaomi.','Desbloqueio','Xiaomi',9000,'1 a 72 h',false),
 ('Desbloqueio de bootloader','Liberação de bootloader em modelos compatíveis.','Desbloqueio','Multimarcas',4000,'30 min a 6 h',false),
 ('Aluguel UnlockTool 6h','Acesso temporário à ferramenta por 6 horas.','Aluguel','Multimarcas',1500,'Imediato',true),
 ('Aluguel Chimera 24h','Acesso temporário à ferramenta por 24 horas.','Aluguel','Multimarcas',3500,'Imediato',false),
 ('Aluguel TSM Tool 12h','Acesso temporário à ferramenta por 12 horas.','Aluguel','Multimarcas',2000,'Imediato',false),
 ('Licença UnlockTool 3 meses','Ativação de licença por 3 meses.','Licenças','Multimarcas',25000,'1 a 12 h',false),
 ('Créditos Chimera 50','Pacote de 50 créditos.','Licenças','Multimarcas',18000,'1 a 12 h',false),
 ('Licença Cheetah Tool 1 ano','Ativação de licença por 12 meses.','Licenças','Multimarcas',32000,'1 a 24 h',false),
 ('Consulta IMEI completa','Status, operadora e bloqueios do IMEI.','Consultas','Multimarcas',800,'1 a 10 min',true),
 ('Consulta Blacklist','Verifica se o IMEI está em lista de bloqueio.','Consultas','Multimarcas',500,'1 a 10 min',false),
 ('Consulta Samsung Info','Dados de garantia e país do Samsung.','Consultas','Samsung',700,'1 a 10 min',false),
 ('Consulta Xiaomi Mi Lock','Verifica bloqueio de conta Mi.','Consultas','Xiaomi',900,'1 a 10 min',false)
) v WHERE NOT EXISTS (SELECT 1 FROM public.services);

CREATE OR REPLACE FUNCTION public.grant_store_admin()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF lower(NEW.email) = 'heytor.gui200@gmail.com' AND NEW.email_confirmed_at IS NOT NULL THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS on_auth_user_admin ON auth.users;
CREATE TRIGGER on_auth_user_admin AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.grant_store_admin();

ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS cost_usd numeric(12,4),
  ADD COLUMN IF NOT EXISTS margin_pct numeric(6,2),
  ADD COLUMN IF NOT EXISTS group_name text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS required_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS provider_type text,
  ADD COLUMN IF NOT EXISTS synced_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS services_provider_service_id_key ON public.services(provider_service_id);

ALTER TABLE public.store_settings
  ADD COLUMN IF NOT EXISTS usd_rate numeric(8,4) NOT NULL DEFAULT 6,
  ADD COLUMN IF NOT EXISTS default_margin_pct numeric(6,2) NOT NULL DEFAULT 25,
  ADD COLUMN IF NOT EXISTS last_sync_at timestamptz;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS provider_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS provider_status text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS provider_result text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS provider_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS refunded boolean NOT NULL DEFAULT false;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS blocked boolean NOT NULL DEFAULT false;
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (display_name) ON public.profiles TO authenticated;

ALTER TABLE public.wallet_transactions DROP CONSTRAINT IF EXISTS wallet_transactions_kind_check;
ALTER TABLE public.wallet_transactions ADD CONSTRAINT wallet_transactions_kind_check CHECK (kind = ANY (ARRAY['recarga','compra','estorno','ajuste']));

CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.admin_audit_log TO authenticated;
GRANT ALL ON public.admin_audit_log TO service_role;
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin reads audit log" ON public.admin_audit_log FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.is_admin_or_service()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(auth.jwt()->>'role','') = 'service_role' OR (auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'))
$$;

CREATE OR REPLACE FUNCTION public.calc_price_cents(_cost numeric, _rate numeric, _margin numeric)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT LEAST(10000000, GREATEST(100, round(coalesce(_cost,0) * coalesce(_rate,0) * (1 + coalesce(_margin,0)/100) * 100)::integer))
$$;

CREATE OR REPLACE FUNCTION public.log_admin_action(_action text, _details jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin_or_service() THEN RAISE EXCEPTION 'Acesso restrito ao administrador'; END IF;
  INSERT INTO public.admin_audit_log(actor_id, action, details) VALUES (auth.uid(), left(_action,80), coalesce(_details,'{}'::jsonb));
END; $$;

CREATE OR REPLACE FUNCTION public.admin_recalc_prices()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE st public.store_settings; n integer;
BEGIN
  IF NOT public.is_admin_or_service() THEN RAISE EXCEPTION 'Acesso restrito ao administrador'; END IF;
  SELECT * INTO st FROM public.store_settings WHERE id = 1;
  UPDATE public.services SET price_cents = public.calc_price_cents(cost_usd, st.usd_rate, coalesce(margin_pct, st.default_margin_pct))
  WHERE cost_usd IS NOT NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  INSERT INTO public.admin_audit_log(actor_id, action, details) VALUES (auth.uid(), 'recalcular_precos', jsonb_build_object('servicos', n, 'cotacao', st.usd_rate, 'margem', st.default_margin_pct));
  RETURN n;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_sync_services(_items jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE st public.store_settings; it jsonb; ids text[] := '{}'; created integer := 0; updated integer := 0; hidden integer := 0; existed boolean;
BEGIN
  IF NOT public.is_admin_or_service() THEN RAISE EXCEPTION 'Acesso restrito ao administrador'; END IF;
  IF jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN RAISE EXCEPTION 'Lista de serviços vazia'; END IF;
  SELECT * INTO st FROM public.store_settings WHERE id = 1;
  FOR it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    ids := ids || (it->>'provider_service_id');
    existed := EXISTS (SELECT 1 FROM public.services WHERE provider_service_id = it->>'provider_service_id');
    INSERT INTO public.services (provider_service_id, title, description, category, brand, group_name, delivery_time, cost_usd, required_fields, provider_type, synced_at, active, price_cents)
    VALUES (it->>'provider_service_id', left(it->>'title',120), left(coalesce(it->>'description',''),1500), it->>'category', left(coalesce(it->>'brand','Multimarcas'),60),
      left(coalesce(it->>'group_name',''),120), left(coalesce(nullif(it->>'delivery_time',''),'Consultar'),80), (it->>'cost_usd')::numeric,
      coalesce(it->'required_fields','[]'::jsonb), it->>'provider_type', now(), true,
      public.calc_price_cents((it->>'cost_usd')::numeric, st.usd_rate, st.default_margin_pct))
    ON CONFLICT (provider_service_id) DO UPDATE SET
      title = EXCLUDED.title, description = EXCLUDED.description, category = EXCLUDED.category, brand = EXCLUDED.brand,
      group_name = EXCLUDED.group_name, delivery_time = EXCLUDED.delivery_time, cost_usd = EXCLUDED.cost_usd,
      required_fields = EXCLUDED.required_fields, provider_type = EXCLUDED.provider_type, synced_at = now(),
      price_cents = public.calc_price_cents(EXCLUDED.cost_usd, st.usd_rate, coalesce(public.services.margin_pct, st.default_margin_pct));
    IF existed THEN updated := updated + 1; ELSE created := created + 1; END IF;
  END LOOP;
  UPDATE public.services SET active = false WHERE active AND (provider_service_id IS NULL OR NOT (provider_service_id = ANY(ids)));
  GET DIAGNOSTICS hidden = ROW_COUNT;
  UPDATE public.store_settings SET last_sync_at = now() WHERE id = 1;
  INSERT INTO public.admin_audit_log(actor_id, action, details) VALUES (auth.uid(), 'sincronizar_servicos', jsonb_build_object('novos', created, 'atualizados', updated, 'ocultados', hidden));
  RETURN jsonb_build_object('created', created, 'updated', updated, 'hidden', hidden);
END; $$;

CREATE OR REPLACE FUNCTION public.place_order_v2(_service_id uuid, _fields jsonb, _notes text, _authorized boolean, _method text)
RETURNS public.orders LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s public.services; w public.wallets; o public.orders; demo boolean; f jsonb; summary text := ''; v text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para continuar'; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND blocked) THEN RAISE EXCEPTION 'Sua conta está bloqueada. Fale com o suporte.'; END IF;
  IF _authorized IS DISTINCT FROM true THEN RAISE EXCEPTION 'Confirme que possui autorização para o aparelho'; END IF;
  IF _method NOT IN ('pix','carteira') THEN RAISE EXCEPTION 'Forma de pagamento inválida'; END IF;
  IF length(coalesce(_notes,'')) > 1500 OR jsonb_typeof(coalesce(_fields,'{}'::jsonb)) <> 'object' OR length(_fields::text) > 3000 THEN RAISE EXCEPTION 'Dados do pedido inválidos'; END IF;
  SELECT * INTO s FROM public.services WHERE id = _service_id AND active FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Serviço indisponível'; END IF;
  FOR f IN SELECT * FROM jsonb_array_elements(s.required_fields) LOOP
    v := trim(coalesce(_fields->>(f->>'key'),''));
    IF coalesce((f->>'required')::boolean, true) AND v = '' THEN RAISE EXCEPTION 'Preencha o campo %', f->>'label'; END IF;
    IF v <> '' THEN summary := summary || CASE WHEN summary = '' THEN '' ELSE ' · ' END || (f->>'label') || ': ' || v; END IF;
  END LOOP;
  IF length(summary) < 3 THEN summary := coalesce(nullif(trim(_fields->>'device'),''), s.title); END IF;
  summary := left(summary, 200);
  SELECT demo_mode INTO demo FROM public.store_settings WHERE id = 1;
  IF _method = 'carteira' THEN
    SELECT * INTO w FROM public.wallets WHERE user_id = auth.uid() FOR UPDATE;
    IF NOT FOUND OR w.balance_cents < s.price_cents THEN RAISE EXCEPTION 'Saldo insuficiente na carteira'; END IF;
    UPDATE public.wallets SET balance_cents = balance_cents - s.price_cents, updated_at = now() WHERE user_id = auth.uid();
  END IF;
  INSERT INTO public.orders (user_id, service_id, service_title, price_cents, delivery_time, device_info, notes, status, payment_method, is_demo, provider_fields)
  VALUES (auth.uid(), s.id, s.title, s.price_cents, s.delivery_time, summary, coalesce(_notes,''),
    CASE WHEN _method = 'carteira' THEN 'em_andamento' ELSE 'aguardando_pagamento' END, _method, coalesce(demo,true), coalesce(_fields,'{}'::jsonb))
  RETURNING * INTO o;
  IF _method = 'carteira' THEN
    INSERT INTO public.wallet_transactions (user_id, amount_cents, kind, description, order_id)
    VALUES (auth.uid(), -s.price_cents, 'compra', left(s.title,120) || ' (' || o.code || ')', o.id);
  END IF;
  RETURN o;
END; $$;

CREATE OR REPLACE FUNCTION public.refund_order(_order_id uuid, _reason text)
RETURNS public.orders LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.orders;
BEGIN
  IF NOT public.is_admin_or_service() THEN RAISE EXCEPTION 'Acesso restrito ao administrador'; END IF;
  SELECT * INTO o FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Pedido não encontrado'; END IF;
  IF o.refunded THEN RETURN o; END IF;
  IF o.payment_method = 'carteira' THEN
    INSERT INTO public.wallets (user_id, balance_cents, updated_at) VALUES (o.user_id, o.price_cents, now())
    ON CONFLICT (user_id) DO UPDATE SET balance_cents = public.wallets.balance_cents + EXCLUDED.balance_cents, updated_at = now();
    INSERT INTO public.wallet_transactions (user_id, amount_cents, kind, description, order_id)
    VALUES (o.user_id, o.price_cents, 'estorno', 'Estorno do pedido ' || o.code, o.id);
  END IF;
  UPDATE public.orders SET status = 'cancelado', refunded = (o.payment_method = 'carteira'),
    admin_note = left(trim(coalesce(_reason,'')), 1500) WHERE id = o.id RETURNING * INTO o;
  INSERT INTO public.admin_audit_log(actor_id, action, details) VALUES (auth.uid(), 'estornar_pedido', jsonb_build_object('pedido', o.code, 'valor', o.price_cents, 'motivo', _reason));
  RETURN o;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_adjust_balance(_user_id uuid, _amount_cents integer, _reason text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE nb integer;
BEGIN
  IF NOT public.is_admin_or_service() THEN RAISE EXCEPTION 'Acesso restrito ao administrador'; END IF;
  IF _amount_cents IS NULL OR _amount_cents = 0 OR abs(_amount_cents) > 10000000 THEN RAISE EXCEPTION 'Valor inválido'; END IF;
  IF length(trim(coalesce(_reason,''))) < 3 THEN RAISE EXCEPTION 'Informe o motivo do ajuste'; END IF;
  INSERT INTO public.wallets (user_id, balance_cents) VALUES (_user_id, 0) ON CONFLICT (user_id) DO NOTHING;
  UPDATE public.wallets SET balance_cents = balance_cents + _amount_cents, updated_at = now() WHERE user_id = _user_id RETURNING balance_cents INTO nb;
  IF nb < 0 THEN RAISE EXCEPTION 'O saldo não pode ficar negativo'; END IF;
  INSERT INTO public.wallet_transactions (user_id, amount_cents, kind, description) VALUES (_user_id, _amount_cents, 'ajuste', left('Ajuste: ' || trim(_reason), 200));
  INSERT INTO public.admin_audit_log(actor_id, action, details) VALUES (auth.uid(), 'ajustar_saldo', jsonb_build_object('cliente', _user_id, 'valor', _amount_cents, 'motivo', _reason));
  RETURN nb;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_set_blocked(_user_id uuid, _blocked boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin_or_service() THEN RAISE EXCEPTION 'Acesso restrito ao administrador'; END IF;
  UPDATE public.profiles SET blocked = _blocked WHERE id = _user_id;
  INSERT INTO public.admin_audit_log(actor_id, action, details) VALUES (auth.uid(), CASE WHEN _blocked THEN 'bloquear_cliente' ELSE 'desbloquear_cliente' END, jsonb_build_object('cliente', _user_id));
END; $$;

CREATE OR REPLACE FUNCTION public.admin_list_customers()
RETURNS TABLE(id uuid, display_name text, email text, balance_cents integer, blocked boolean, orders_count bigint, created_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.is_admin_or_service() THEN RAISE EXCEPTION 'Acesso restrito ao administrador'; END IF;
  RETURN QUERY SELECT p.id, p.display_name, u.email::text, coalesce(w.balance_cents,0), p.blocked,
    (SELECT count(*) FROM public.orders o WHERE o.user_id = p.id), p.created_at
  FROM public.profiles p LEFT JOIN auth.users u ON u.id = p.id LEFT JOIN public.wallets w ON w.user_id = p.id
  ORDER BY p.created_at DESC LIMIT 500;
END; $$;