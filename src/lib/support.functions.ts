import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

const digits = (v?: string) => (v ?? '').replace(/\D/g, '');

export const listTickets = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  let q = context.supabase.from('support_tickets').select('id, code, user_id, subject, whatsapp, order_code, status, created_at, updated_at').order('updated_at', { ascending: false }).limit(200);
  if (!role.data) q = q.eq('user_id', context.userId);
  const { data, error } = await q;
  if (error) throw new Error('Não foi possível carregar os chamados.');
  return { isAdmin: !!role.data, tickets: data ?? [] };
});

export const getTicketMessages = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ ticketId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.from('support_messages').select('id, is_admin, body, created_at').eq('ticket_id', data.ticketId).order('created_at');
    if (error) throw new Error('Não foi possível carregar as mensagens.');
    return rows ?? [];
  });

export const openTicket = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ subject: z.string().trim().min(3).max(120), body: z.string().trim().min(1).max(4000), whatsapp: z.string().max(25).optional(), orderCode: z.string().trim().max(40).optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const w = digits(data.whatsapp);
    if (w && (w.length < 10 || w.length > 13)) throw new Error('WhatsApp inválido. Use DDD + número.');
    const { data: t, error } = await context.supabase.from('support_tickets').insert({ user_id: context.userId, subject: data.subject, whatsapp: w || null, order_code: data.orderCode || null }).select('id, code').single();
    if (error || !t) throw new Error('Não foi possível abrir o chamado.');
    const m = await context.supabase.from('support_messages').insert({ ticket_id: t.id, author_id: context.userId, is_admin: false, body: data.body });
    if (m.error) throw new Error('Chamado criado, mas a mensagem não foi salva.');
    return t;
  });

export const replyTicket = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ ticketId: z.string().uuid(), body: z.string().trim().min(1).max(4000) }).parse(d))
  .handler(async ({ data, context }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    const { error } = await context.supabase.from('support_messages').insert({ ticket_id: data.ticketId, author_id: context.userId, is_admin: !!role.data, body: data.body });
    if (error) throw new Error('Não foi possível enviar. O chamado pode estar fechado.');
    return { ok: true };
  });

export const setTicketStatus = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({ ticketId: z.string().uuid(), status: z.enum(['aberto', 'respondido', 'fechado']) }).parse(d))
  .handler(async ({ data, context }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (!role.data) throw new Error('Acesso restrito ao administrador.');
    const { error } = await context.supabase.from('support_tickets').update({ status: data.status }).eq('id', data.ticketId);
    if (error) throw new Error('Não foi possível alterar o chamado.');
    return { ok: true };
  });
