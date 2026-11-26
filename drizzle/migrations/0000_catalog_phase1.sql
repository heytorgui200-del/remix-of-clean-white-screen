CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  sort_order integer NOT NULL DEFAULT 100,
  icon text NOT NULL DEFAULT '',
  parent_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  margin_pct numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads categories" ON public.categories FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admin manages categories" ON public.categories FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

INSERT INTO public.categories (name, slug, sort_order, icon) VALUES
 ('FRP / Google Lock','frp',10,'smartphone'),('MDM','mdm',20,'shield'),('iCloud / ECID','icloud',30,'apple'),
 ('Conta Mi / Xiaomi','xiaomi',40,'user'),('Samsung KG / Knox','samsung-kg',50,'lock'),('Operadora','carrier',60,'signal'),
 ('Consulta IMEI / Blacklist','consulta',70,'search'),('Créditos e ativação de ferramentas','creditos',80,'key'),
 ('Aluguel de ferramenta','aluguel',90,'clock'),('Outros','outros',100,'box'),('Não categorizado','nao-categorizado',999,'help');

ALTER TABLE public.services
  ADD COLUMN original_title text,
  ADD COLUMN original_description text,
  ADD COLUMN is_new boolean NOT NULL DEFAULT false,
  ADD COLUMN locked_fields text[] NOT NULL DEFAULT '{}',
  ADD COLUMN category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  ADD COLUMN manual_price_cents integer,
  ADD COLUMN translated_at timestamptz,
  ADD COLUMN min_qty integer,
  ADD COLUMN max_qty integer;
UPDATE public.services SET original_title = title, original_description = description WHERE original_title IS NULL;
UPDATE public.services s SET category_id = (SELECT id FROM public.categories WHERE slug='nao-categorizado') WHERE category_id IS NULL;

ALTER TABLE public.store_settings ADD COLUMN rounding text NOT NULL DEFAULT 'none';

CREATE TABLE public.sync_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'running',
  source text NOT NULL DEFAULT 'manual',
  created integer NOT NULL DEFAULT 0,
  updated integer NOT NULL DEFAULT 0,
  hidden integer NOT NULL DEFAULT 0,
  translated integer NOT NULL DEFAULT 0,
  error text NOT NULL DEFAULT ''
);
GRANT SELECT ON public.sync_runs TO authenticated;
GRANT ALL ON public.sync_runs TO service_role;
ALTER TABLE public.sync_runs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin reads sync runs" ON public.sync_runs FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.round_price_cents(_cents integer, _mode text)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE
    WHEN _mode = '90' THEN GREATEST(90, (ceil(_cents / 100.0) * 100)::integer - 10)
    WHEN _mode = 'inteiro' THEN (ceil(_cents / 100.0) * 100)::integer
    ELSE _cents END
$$;

CREATE OR REPLACE FUNCTION public.effective_price_cents(_cost numeric, _manual integer, _svc_margin numeric, _cat_margin numeric, _rate numeric, _default_margin numeric, _rounding text)
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO 'public' AS $$
  SELECT CASE WHEN _manual IS NOT NULL THEN _manual
    ELSE public.round_price_cents(public.calc_price_cents(_cost, _rate, coalesce(_svc_margin, _cat_margin, _default_margin)), _rounding) END
$$;

CREATE OR REPLACE FUNCTION public.admin_recalc_prices()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE st public.store_settings; n integer;
BEGIN
  IF NOT public.is_admin_or_service() THEN RAISE EXCEPTION 'Acesso restrito ao administrador'; END IF;
  SELECT * INTO st FROM public.store_settings WHERE id = 1;
  UPDATE public.services s SET price_cents = public.effective_price_cents(s.cost_usd, s.manual_price_cents, s.margin_pct,
      (SELECT c.margin_pct FROM public.categories c WHERE c.id = s.category_id), st.usd_rate, st.default_margin_pct, st.rounding)
  WHERE s.cost_usd IS NOT NULL OR s.manual_price_cents IS NOT NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  INSERT INTO public.admin_audit_log(actor_id, action, details) VALUES (auth.uid(), 'recalcular_precos', jsonb_build_object('servicos', n, 'cotacao', st.usd_rate, 'margem', st.default_margin_pct));
  RETURN n;
END; $$;

-- Novos entram inativos; campos editados à mão (locked_fields) nunca são sobrescritos.
CREATE OR REPLACE FUNCTION public.admin_sync_services(_items jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE st public.store_settings; it jsonb; ids text[] := '{}'; created integer := 0; updated integer := 0; hidden integer := 0;
  cur public.services; cat public.categories; lk text[]; newcost numeric;
BEGIN
  IF NOT public.is_admin_or_service() THEN RAISE EXCEPTION 'Acesso restrito ao administrador'; END IF;
  IF jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN RAISE EXCEPTION 'Lista de serviços vazia'; END IF;
  SELECT * INTO st FROM public.store_settings WHERE id = 1;
  FOR it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    ids := ids || (it->>'provider_service_id');
    SELECT * INTO cat FROM public.categories WHERE slug = coalesce(it->>'category_slug','nao-categorizado');
    IF NOT FOUND THEN SELECT * INTO cat FROM public.categories WHERE slug = 'nao-categorizado'; END IF;
    newcost := (it->>'cost_usd')::numeric;
    SELECT * INTO cur FROM public.services WHERE provider_service_id = it->>'provider_service_id' FOR UPDATE;
    IF NOT FOUND THEN
      INSERT INTO public.services (provider_service_id, title, description, original_title, original_description, category, category_id, brand, group_name,
        delivery_time, cost_usd, required_fields, provider_type, min_qty, max_qty, synced_at, active, is_new, price_cents)
      VALUES (it->>'provider_service_id', left(it->>'title',120), left(coalesce(it->>'description',''),1500), left(it->>'title',200), left(coalesce(it->>'description',''),1500),
        cat.name, cat.id, left(coalesce(it->>'brand','Multimarcas'),60), left(coalesce(it->>'group_name',''),120),
        left(coalesce(nullif(it->>'delivery_time',''),'Consultar'),80), newcost, coalesce(it->'required_fields','[]'::jsonb), it->>'provider_type',
        nullif(it->>'min_qty','')::integer, nullif(it->>'max_qty','')::integer, now(), false, true,
        public.effective_price_cents(newcost, NULL, NULL, cat.margin_pct, st.usd_rate, st.default_margin_pct, st.rounding));
      created := created + 1;
    ELSE
      lk := cur.locked_fields;
      IF cur.cost_usd IS DISTINCT FROM newcost OR cur.original_title IS DISTINCT FROM left(it->>'title',200)
         OR coalesce(cur.original_description,'') IS DISTINCT FROM left(coalesce(it->>'description',''),1500) OR NOT cur.active AND NOT cur.is_new THEN
        updated := updated + 1;
      END IF;
      UPDATE public.services SET
        original_title = left(it->>'title',200), original_description = left(coalesce(it->>'description',''),1500),
        translated_at = CASE WHEN cur.original_title IS DISTINCT FROM left(it->>'title',200) THEN NULL ELSE cur.translated_at END,
        category = CASE WHEN 'category' = ANY(lk) OR cur.category_id IS DISTINCT FROM (SELECT id FROM public.categories WHERE slug='nao-categorizado') AND cur.category_id IS NOT NULL AND cur.translated_at IS NOT NULL THEN cur.category ELSE cat.name END,
        category_id = CASE WHEN 'category' = ANY(lk) OR cur.category_id IS DISTINCT FROM (SELECT id FROM public.categories WHERE slug='nao-categorizado') AND cur.category_id IS NOT NULL AND cur.translated_at IS NOT NULL THEN cur.category_id ELSE cat.id END,
        brand = CASE WHEN 'brand' = ANY(lk) THEN cur.brand ELSE left(coalesce(it->>'brand','Multimarcas'),60) END,
        group_name = left(coalesce(it->>'group_name',''),120),
        delivery_time = CASE WHEN 'delivery_time' = ANY(lk) THEN cur.delivery_time ELSE left(coalesce(nullif(it->>'delivery_time',''),'Consultar'),80) END,
        required_fields = CASE WHEN 'required_fields' = ANY(lk) THEN cur.required_fields ELSE coalesce(it->'required_fields','[]'::jsonb) END,
        cost_usd = newcost, provider_type = it->>'provider_type',
        min_qty = nullif(it->>'min_qty','')::integer, max_qty = nullif(it->>'max_qty','')::integer, synced_at = now(),
        active = CASE WHEN cur.active OR cur.is_new OR 'active' = ANY(lk) THEN cur.active ELSE true END
      WHERE id = cur.id;
    END IF;
  END LOOP;
  UPDATE public.services s SET price_cents = public.effective_price_cents(s.cost_usd, s.manual_price_cents, s.margin_pct,
      (SELECT c.margin_pct FROM public.categories c WHERE c.id = s.category_id), st.usd_rate, st.default_margin_pct, st.rounding)
  WHERE s.provider_service_id = ANY(ids);
  UPDATE public.services SET active = false WHERE active AND provider_service_id IS NOT NULL AND NOT (provider_service_id = ANY(ids));
  GET DIAGNOSTICS hidden = ROW_COUNT;
  UPDATE public.store_settings SET last_sync_at = now() WHERE id = 1;
  INSERT INTO public.admin_audit_log(actor_id, action, details) VALUES (auth.uid(), 'sincronizar_servicos', jsonb_build_object('novos', created, 'atualizados', updated, 'ocultados', hidden));
  RETURN jsonb_build_object('created', created, 'updated', updated, 'hidden', hidden);
END; $$;