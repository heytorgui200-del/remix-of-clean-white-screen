CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT (_user_id = auth.uid() OR coalesce(auth.jwt()->>'role','') = 'service_role') AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;
CREATE TABLE public.pix_creation_guards (user_id uuid PRIMARY KEY, lease_id uuid, lease_until timestamptz, attempts timestamptz[] NOT NULL DEFAULT '{}');
REVOKE ALL ON public.pix_creation_guards FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.pix_creation_guards TO service_role;
ALTER TABLE public.pix_creation_guards ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.reserve_pix_creation(_user_id uuid, _amount integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE g public.pix_creation_guards; c public.pix_charges; token uuid := gen_random_uuid(); recent timestamptz[];
BEGIN
 IF coalesce(auth.jwt()->>'role','') <> 'service_role' THEN RAISE EXCEPTION 'Acesso negado'; END IF;
 IF _amount IS NULL OR _amount < 500 OR _amount > 1000000 THEN RAISE EXCEPTION 'Valor inválido'; END IF;
 INSERT INTO public.pix_creation_guards(user_id) VALUES (_user_id) ON CONFLICT DO NOTHING;
 SELECT * INTO g FROM public.pix_creation_guards WHERE user_id = _user_id FOR UPDATE;
 SELECT * INTO c FROM public.pix_charges WHERE user_id = _user_id AND amount_cents = _amount AND status = 'pendente' AND credited_at IS NULL AND expires_at > now() AND created_at > now() - interval '15 minutes' ORDER BY created_at DESC LIMIT 1;
 IF FOUND THEN RETURN jsonb_build_object('charge_id', c.id); END IF;
 IF g.lease_until > now() THEN RAISE EXCEPTION 'PIX sendo gerado. Aguarde alguns instantes.'; END IF;
 SELECT coalesce(array_agg(t), '{}') INTO recent FROM unnest(g.attempts) t WHERE t > now() - interval '10 minutes';
 IF cardinality(recent) >= 3 THEN RAISE EXCEPTION 'Limite de PIX atingido. Aguarde 10 minutos.'; END IF;
 UPDATE public.pix_creation_guards SET lease_id = token, lease_until = now() + interval '2 minutes', attempts = array_append(recent, now()) WHERE user_id = _user_id;
 RETURN jsonb_build_object('lease_id', token);
END $$;
CREATE OR REPLACE FUNCTION public.release_pix_creation(_user_id uuid, _lease_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$ BEGIN
 IF coalesce(auth.jwt()->>'role','') <> 'service_role' THEN RAISE EXCEPTION 'Acesso negado'; END IF;
 UPDATE public.pix_creation_guards SET lease_until = NULL, lease_id = NULL WHERE user_id = _user_id AND lease_id = _lease_id;
END $$;
REVOKE ALL ON FUNCTION public.reserve_pix_creation(uuid, integer), public.release_pix_creation(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_pix_creation(uuid, integer), public.release_pix_creation(uuid, uuid) TO service_role;
CREATE UNIQUE INDEX wallet_order_kind_once ON public.wallet_transactions(order_id, kind) WHERE order_id IS NOT NULL AND kind IN ('compra','estorno');
CREATE OR REPLACE FUNCTION public.guard_order_financial_state() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN
 IF TG_OP = 'INSERT' AND NEW.payment_method IS DISTINCT FROM 'carteira' THEN RAISE EXCEPTION 'Use o saldo da carteira'; END IF;
 IF TG_OP = 'UPDATE' THEN
  IF OLD.refunded AND (NOT NEW.refunded OR NEW.status = 'em_andamento') THEN RAISE EXCEPTION 'Pedido estornado não pode ser reaberto'; END IF;
  IF NOT OLD.refunded AND NEW.refunded AND OLD.provider_status IN ('enviando','aguardando_reconciliacao') THEN RAISE EXCEPTION 'Confirme o envio com o fornecedor antes de estornar'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER orders_financial_guard BEFORE INSERT OR UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.guard_order_financial_state();
CREATE OR REPLACE FUNCTION public.immutable_wallet_ledger() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN RAISE EXCEPTION 'Extrato financeiro imutável'; END $$;
CREATE TRIGGER wallet_ledger_immutable BEFORE UPDATE OR DELETE ON public.wallet_transactions FOR EACH ROW EXECUTE FUNCTION public.immutable_wallet_ledger();