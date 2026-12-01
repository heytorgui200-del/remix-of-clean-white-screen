CREATE TABLE public.pix_charges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  provider_id text NOT NULL UNIQUE,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  bonus_cents integer NOT NULL DEFAULT 0 CHECK (bonus_cents >= 0),
  status text NOT NULL DEFAULT 'pendente',
  br_code text NOT NULL DEFAULT '',
  br_code_base64 text NOT NULL DEFAULT '',
  dev_mode boolean NOT NULL DEFAULT false,
  expires_at timestamptz,
  credited_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pix_charges_user_idx ON public.pix_charges (user_id, created_at DESC);
GRANT SELECT ON public.pix_charges TO authenticated;
GRANT ALL ON public.pix_charges TO service_role;
ALTER TABLE public.pix_charges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads own pix charges" ON public.pix_charges FOR SELECT TO authenticated USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS topup_bonus jsonb NOT NULL DEFAULT '[{"min_cents":10000,"pct":3},{"min_cents":20000,"pct":5}]'::jsonb;

CREATE OR REPLACE FUNCTION public.credit_pix_charge(_provider_id text)
RETURNS public.pix_charges LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE c public.pix_charges; total integer;
BEGIN
  SELECT * INTO c FROM public.pix_charges WHERE provider_id = _provider_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Cobrança não encontrada'; END IF;
  IF c.credited_at IS NOT NULL THEN RETURN c; END IF;
  total := c.amount_cents + c.bonus_cents;
  UPDATE public.pix_charges SET status = 'pago', credited_at = now() WHERE id = c.id RETURNING * INTO c;
  INSERT INTO public.wallets (user_id, balance_cents) VALUES (c.user_id, total)
  ON CONFLICT (user_id) DO UPDATE SET balance_cents = public.wallets.balance_cents + EXCLUDED.balance_cents, updated_at = now();
  INSERT INTO public.wallet_transactions (user_id, amount_cents, kind, description)
  VALUES (c.user_id, total, 'recarga', 'Recarga PIX' || CASE WHEN c.bonus_cents > 0 THEN ' + bônus' ELSE '' END);
  RETURN c;
END; $$;
REVOKE ALL ON FUNCTION public.credit_pix_charge(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_pix_charge(text) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_wallet_total()
RETURNS bigint LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Acesso restrito ao administrador'; END IF;
  RETURN (SELECT coalesce(sum(balance_cents), 0) FROM public.wallets);
END; $$;
REVOKE ALL ON FUNCTION public.admin_wallet_total() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_wallet_total() TO authenticated;