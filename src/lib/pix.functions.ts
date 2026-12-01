import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { parseBonusTiers, topupBonusCents } from './wallet-rules';

const view = (c: { id: string; amount_cents: number; bonus_cents: number; status: string; br_code: string; br_code_base64: string; expires_at: string | null; credited_at: string | null }) =>
  ({ id: c.id, amountCents: c.amount_cents, bonusCents: c.bonus_cents, status: c.status, brCode: c.br_code, qr: c.br_code_base64, expiresAt: c.expires_at, paid: !!c.credited_at });

export const createPixCharge = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ amountCents: z.number().int().min(500, 'Valor mínimo de R$ 5,00.').max(1000000, 'Valor máximo de R$ 10.000,00.') }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const [{ data: profile }, { data: settings }] = await Promise.all([
      supabaseAdmin.from('profiles').select('blocked').eq('id', context.userId).maybeSingle(),
      supabaseAdmin.from('store_settings').select('demo_mode, topup_bonus').eq('id', 1).maybeSingle(),
    ]);
    if (profile?.blocked) throw new Error('Sua conta está bloqueada. Fale com o suporte.');
    if (!settings || settings.demo_mode) throw new Error('A recarga automática é liberada quando a loja sair do modo demonstração.');
    const { createPixQr } = await import('./abacatepay.server');
    // O valor e o bônus são decididos aqui no servidor; o navegador só escolhe quanto quer pagar.
    const bonus = topupBonusCents(data.amountCents, parseBonusTiers(settings.topup_bonus));
    const reserved = await supabaseAdmin.rpc('reserve_pix_creation', { _user_id: context.userId, _amount: data.amountCents });
    if (reserved.error) throw new Error(reserved.error.message);
    const reservation = z.object({ charge_id: z.string().uuid().optional(), lease_id: z.string().uuid().optional() }).parse(reserved.data);
    if (reservation.charge_id) {
      const existing = await supabaseAdmin.from('pix_charges').select('*').eq('id', reservation.charge_id).eq('user_id', context.userId).single();
      if (existing.error || !existing.data) throw new Error('Não foi possível recuperar o PIX.');
      return view(existing.data);
    }
    const lease = reservation.lease_id;
    if (!lease) throw new Error('Não foi possível reservar o PIX.');
    try {
    const qr = await createPixQr(data.amountCents, lease);
    if (qr.amount !== data.amountCents) throw new Error('Valor do PIX divergente. Tente novamente.');
    const { data: row, error } = await supabaseAdmin.from('pix_charges').insert({
      user_id: context.userId, provider_id: qr.id, amount_cents: qr.amount, bonus_cents: bonus,
      br_code: qr.brCode, br_code_base64: qr.brCodeBase64, dev_mode: qr.devMode, expires_at: qr.expiresAt,
    }).select('*').single();
    if (error || !row) throw new Error('Não foi possível registrar o PIX.');
    return view(row);
    } finally {
      await supabaseAdmin.rpc('release_pix_creation', { _user_id: context.userId, _lease_id: lease });
    }
  });

export const getPixCharge = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    // Leitura com a sessão do cliente: só o dono enxerga a cobrança.
    const { data: own } = await context.supabase.from('pix_charges').select('*').eq('id', data.id).eq('user_id', context.userId).maybeSingle();
    if (!own) throw new Error('Cobrança não encontrada.');
    if (own.credited_at || own.status !== 'pendente') return view(own);
    const { settlePixCharge } = await import('./abacatepay.server');
    try { const s = await settlePixCharge(own.provider_id); return view(s ?? own); } catch { return view(own); }
  });

export const saveTopupBonus = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ tiers: z.array(z.object({ min_cents: z.number().int().min(500).max(1000000), pct: z.number().min(0.1).max(50) })).max(5) }).parse(d))
  .handler(async ({ data, context }) => {
    const role = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
    if (!role.data) throw new Error('Acesso restrito ao administrador.');
    const { error } = await context.supabase.from('store_settings').update({ topup_bonus: data.tiers }).eq('id', 1);
    if (error) throw new Error('Não foi possível salvar o bônus.');
    await context.supabase.rpc('log_admin_action', { _action: 'salvar_bonus_recarga', _details: { faixas: data.tiers } });
    return { success: true };
  });
