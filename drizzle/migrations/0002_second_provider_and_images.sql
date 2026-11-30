ALTER TABLE public.services ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'gsm_global';
ALTER TABLE public.services ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS provider text;
CREATE INDEX IF NOT EXISTS services_provider_psid_idx ON public.services(provider, provider_service_id);

UPDATE public.orders o SET provider = s.provider FROM public.services s WHERE s.id = o.service_id AND o.provider IS NULL;

CREATE OR REPLACE FUNCTION public.set_order_provider() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.provider IS NULL THEN SELECT provider INTO NEW.provider FROM public.services WHERE id = NEW.service_id; END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS orders_set_provider ON public.orders;
CREATE TRIGGER orders_set_provider BEFORE INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_order_provider();

DROP FUNCTION IF EXISTS public.admin_sync_services(jsonb);
CREATE OR REPLACE FUNCTION public.admin_sync_services(_items jsonb, _provider text DEFAULT 'gsm_global')
 RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE st public.store_settings; it jsonb; ids text[] := '{}'; created integer := 0; updated integer := 0; hidden integer := 0;
  cur public.services; cat public.categories; lk text[]; newcost numeric;
BEGIN
  IF NOT public.is_admin_or_service() THEN RAISE EXCEPTION 'Acesso restrito ao administrador'; END IF;
  IF _provider NOT IN ('gsm_global','provider_2') THEN RAISE EXCEPTION 'Fornecedor inválido'; END IF;
  IF jsonb_typeof(_items) <> 'array' OR jsonb_array_length(_items) = 0 THEN RAISE EXCEPTION 'Lista de serviços vazia'; END IF;
  SELECT * INTO st FROM public.store_settings WHERE id = 1;
  FOR it IN SELECT * FROM jsonb_array_elements(_items) LOOP
    ids := ids || (it->>'provider_service_id');
    SELECT * INTO cat FROM public.categories WHERE slug = coalesce(it->>'category_slug','nao-categorizado');
    IF NOT FOUND THEN SELECT * INTO cat FROM public.categories WHERE slug = 'nao-categorizado'; END IF;
    newcost := (it->>'cost_usd')::numeric;
    SELECT * INTO cur FROM public.services WHERE provider = _provider AND provider_service_id = it->>'provider_service_id' FOR UPDATE;
    IF NOT FOUND THEN
      INSERT INTO public.services (provider, provider_service_id, title, description, original_title, original_description, category, category_id, brand, group_name,
        delivery_time, cost_usd, required_fields, provider_type, min_qty, max_qty, synced_at, active, is_new, price_cents, subcategory, service_type, region)
      VALUES (_provider, it->>'provider_service_id', left(it->>'title',120), left(coalesce(it->>'description',''),1500), left(it->>'title',200), left(coalesce(it->>'description',''),1500),
        cat.name, cat.id, left(coalesce(it->>'brand','Multimarcas'),60), left(coalesce(it->>'group_name',''),120),
        left(coalesce(nullif(it->>'delivery_time',''),'Consultar'),80), newcost, coalesce(it->'required_fields','[]'::jsonb), it->>'provider_type',
        nullif(it->>'min_qty','')::integer, nullif(it->>'max_qty','')::integer, now(), false, true,
        public.effective_price_cents(newcost, NULL, NULL, cat.margin_pct, st.usd_rate, st.default_margin_pct, st.rounding),
        left(coalesce(it->>'subcategory',''),60), coalesce(it->>'service_type','outros'), coalesce(it->>'region','Global'));
      created := created + 1;
    ELSE
      lk := cur.locked_fields;
      IF cur.cost_usd IS DISTINCT FROM newcost OR cur.original_title IS DISTINCT FROM left(it->>'title',200)
         OR coalesce(cur.original_description,'') IS DISTINCT FROM left(coalesce(it->>'description',''),1500) THEN
        updated := updated + 1;
      END IF;
      UPDATE public.services SET
        original_title = left(it->>'title',200), original_description = left(coalesce(it->>'description',''),1500),
        translated_at = CASE WHEN cur.original_title IS DISTINCT FROM left(it->>'title',200) THEN NULL ELSE cur.translated_at END,
        category = CASE WHEN 'category' = ANY(lk) THEN cur.category ELSE cat.name END,
        category_id = CASE WHEN 'category' = ANY(lk) THEN cur.category_id ELSE cat.id END,
        subcategory = CASE WHEN 'subcategory' = ANY(lk) THEN cur.subcategory ELSE left(coalesce(it->>'subcategory',''),60) END,
        service_type = CASE WHEN 'service_type' = ANY(lk) THEN cur.service_type ELSE coalesce(it->>'service_type','outros') END,
        region = CASE WHEN 'region' = ANY(lk) THEN cur.region ELSE coalesce(it->>'region','Global') END,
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
  WHERE s.provider = _provider AND s.provider_service_id = ANY(ids);
  UPDATE public.services SET active = false WHERE provider = _provider AND active AND provider_service_id IS NOT NULL AND NOT (provider_service_id = ANY(ids));
  GET DIAGNOSTICS hidden = ROW_COUNT;
  UPDATE public.store_settings SET last_sync_at = now() WHERE id = 1;
  INSERT INTO public.admin_audit_log(actor_id, action, details) VALUES (auth.uid(), 'sincronizar_servicos', jsonb_build_object('fornecedor', _provider, 'novos', created, 'atualizados', updated, 'ocultados', hidden));
  RETURN jsonb_build_object('created', created, 'updated', updated, 'hidden', hidden);
END; $function$;
REVOKE ALL ON FUNCTION public.admin_sync_services(jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_sync_services(jsonb, text) TO authenticated, service_role;

ALTER TABLE public.sync_runs ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'gsm_global';

UPDATE public.store_settings SET default_margin_pct = 30 WHERE id = 1;
UPDATE public.services s SET price_cents = public.effective_price_cents(s.cost_usd, s.manual_price_cents, s.margin_pct,
  (SELECT c.margin_pct FROM public.categories c WHERE c.id = s.category_id), st.usd_rate, st.default_margin_pct, st.rounding)
FROM public.store_settings st WHERE st.id = 1 AND s.cost_usd IS NOT NULL;

CREATE POLICY "Public reads service images" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'service-images');
CREATE POLICY "Admin uploads service images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'service-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin updates service images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'service-images' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin deletes service images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'service-images' AND public.has_role(auth.uid(), 'admin'));