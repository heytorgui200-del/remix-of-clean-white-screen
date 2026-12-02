CREATE TABLE public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE DEFAULT ('SUP-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,6))),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 3 AND 120),
  whatsapp text CHECK (whatsapp IS NULL OR whatsapp ~ '^[0-9]{10,13}$'),
  order_code text CHECK (order_code IS NULL OR char_length(order_code) <= 40),
  status text NOT NULL DEFAULT 'aberto' CHECK (status IN ('aberto','respondido','fechado')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  author_id uuid NOT NULL DEFAULT auth.uid(),
  is_admin boolean NOT NULL DEFAULT false,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.support_tickets(user_id);
CREATE INDEX ON public.support_messages(ticket_id);
GRANT SELECT, INSERT ON public.support_tickets TO authenticated;
GRANT UPDATE (status) ON public.support_tickets TO authenticated;
GRANT SELECT, INSERT ON public.support_messages TO authenticated;
GRANT ALL ON public.support_tickets, public.support_messages TO service_role;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own or admin read tickets" ON public.support_tickets FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "create own ticket" ON public.support_tickets FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND status = 'aberto');
CREATE POLICY "admin updates ticket" ON public.support_tickets FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "read messages of visible tickets" ON public.support_messages FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id AND (t.user_id = auth.uid() OR public.has_role(auth.uid(),'admin'))));
CREATE POLICY "write messages" ON public.support_messages FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND is_admin = public.has_role(auth.uid(),'admin')
    AND EXISTS (SELECT 1 FROM public.support_tickets t WHERE t.id = ticket_id AND (public.has_role(auth.uid(),'admin') OR (t.user_id = auth.uid() AND t.status <> 'fechado'))));
CREATE OR REPLACE FUNCTION public.support_message_touch() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.support_tickets SET updated_at = now(),
    status = CASE WHEN NEW.is_admin THEN 'respondido' ELSE 'aberto' END
  WHERE id = NEW.ticket_id AND (NEW.is_admin OR status <> 'fechado');
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.support_message_touch() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER support_message_touch AFTER INSERT ON public.support_messages FOR EACH ROW EXECUTE FUNCTION public.support_message_touch();