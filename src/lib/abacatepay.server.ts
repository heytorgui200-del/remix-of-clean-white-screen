// Chamadas à AbacatePay. Só no servidor: a chave nunca chega ao navegador.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const BASE = 'https://api.abacatepay.com/v2';
// Chave pública da AbacatePay usada para assinar o corpo (docs: Segurança dos webhooks). Igual para todas as contas.
const ABACATEPAY_PUBLIC_KEY = 't9dXRhHHo3yDEj5pVDYz0frf7q6bMKyMRmxxCPIPp3RCplBfXRxqlC6ZpiWmOqj4L63qEaeUOtrCI8P0VMUgo6iIga2ri9ogaHFs0WIIywSMg0q7RmBfybe1E5XJcfC4IW3alNqym0tXoAKkzvfEjZxV6bE0oG2zJrNNYmUCKZyV0KZ3JS8Votf9EAWWYdiDkMkpbMdPggfh1EqHlVkMiTady6jOR3hyzGEHrIz2Ret0xHKMbiqkr9HS1JhNHDX9';

export type PixQr = { id: string; amount: number; status: string; brCode: string; brCodeBase64: string; devMode: boolean; expiresAt: string | null };

function key() {
  const k = process.env['ABACATEPAY_API_KEY'];
  if (!k) throw new Error('Recarga automática ainda não configurada.');
  return k;
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { ...init, signal: AbortSignal.timeout(30_000), redirect: 'manual', headers: { Authorization: `Bearer ${key()}`, 'Content-Type': 'application/json', ...(init.headers ?? {}) } });
  const body = (await res.json().catch(() => null)) as { data?: T; error?: unknown } | null;
  if (!res.ok || !body?.data) {
    console.error('AbacatePay HTTP', res.status);
    throw new Error('O PIX está indisponível agora. Tente novamente em instantes.');
  }
  return body.data;
}

export function createPixQr(amountCents: number, externalId: string) {
  return call<PixQr>('/transparents/create', { method: 'POST', body: JSON.stringify({ method: 'PIX', data: { amount: amountCents, expiresIn: 3600, description: 'Recarga QuebrouFRP', metadata: { externalId } } }) });
}

export function checkPixQr(id: string) {
  return call<{ status: string; expiresAt?: string }>(`/transparents/check?id=${encodeURIComponent(id)}`);
}

function safeEqual(a: string, b: string) {
  const digest = (s: string) => createHash('sha256').update(s, 'utf8').digest();
  return timingSafeEqual(digest(a), digest(b));
}

export function webhookSecretOk(received: string) {
  const expected = process.env['ABACATEPAY_WEBHOOK_SECRET'];
  return !!expected && !!received && safeEqual(received, expected);
}

export function webhookSignatureOk(rawBody: string, signature: string) {
  const expected = createHmac('sha256', ABACATEPAY_PUBLIC_KEY).update(rawBody).digest('base64');
  return !!signature && safeEqual(expected, signature);
}

/** Confere na AbacatePay se a cobrança está paga e credita a carteira uma única vez. */
export async function settlePixCharge(providerId: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data: charge } = await supabaseAdmin.from('pix_charges').select('*').eq('provider_id', providerId).maybeSingle();
  if (!charge) return null;
  if (charge.credited_at) return charge;
  const st = await checkPixQr(providerId);
  if (st.status === 'PAID') {
    const r = await supabaseAdmin.rpc('credit_pix_charge', { _provider_id: providerId });
    if (r.error) throw new Error(r.error.message);
    return r.data;
  }
  const status = st.status === 'EXPIRED' ? 'expirado' : st.status === 'CANCELLED' ? 'cancelado' : 'pendente';
  if (status !== charge.status) await supabaseAdmin.from('pix_charges').update({ status }).eq('id', charge.id).is('credited_at', null);
  return { ...charge, status };
}
