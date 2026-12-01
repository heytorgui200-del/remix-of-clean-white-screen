// Regras puras da carteira: bônus por faixa de recarga e saldo convertido em "acessos".
export type BonusTier = { min_cents: number; pct: number };

export function parseBonusTiers(raw: unknown): BonusTier[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map(t => ({ min_cents: Math.round(Number((t as BonusTier)?.min_cents)), pct: Number((t as BonusTier)?.pct) }))
    .filter(t => Number.isFinite(t.min_cents) && t.min_cents > 0 && Number.isFinite(t.pct) && t.pct > 0 && t.pct <= 50)
    .sort((a, b) => a.min_cents - b.min_cents);
}

/** Bônus da maior faixa atingida, arredondado para baixo em centavos. */
export function topupBonusCents(amountCents: number, tiers: BonusTier[]): number {
  let pct = 0;
  for (const t of tiers) if (amountCents >= t.min_cents) pct = Math.max(pct, t.pct);
  return Math.floor((amountCents * pct) / 100);
}

/** Quantos aluguéis do mais barato cabem no saldo. */
export function rentalsFor(balanceCents: number, cheapestRentalCents: number): number {
  if (!cheapestRentalCents || cheapestRentalCents <= 0 || balanceCents <= 0) return 0;
  return Math.floor(balanceCents / cheapestRentalCents);
}

/** Valor da recarga para cobrir o que falta numa compra (mínimo R$ 5,00). */
export function missingTopupCents(priceCents: number, balanceCents: number): number {
  return Math.max(500, priceCents - Math.max(0, balanceCents));
}

export type WalletOrder = { id: string; service_id: string; service_title: string; status: string; price_cents: number; created_at: string; provider_fields: unknown; refunded?: boolean };

/** Serviço que o cliente mais comprou (pedidos não estornados). */
export function favoriteService(orders: WalletOrder[]): { service_id: string; title: string; price_cents: number } | null {
  const count = new Map<string, { n: number; o: WalletOrder }>();
  for (const o of orders) { if (o.refunded || o.status === 'cancelado') continue; const c = count.get(o.service_id); count.set(o.service_id, { n: (c?.n ?? 0) + 1, o: c?.o ?? o }); }
  let best: { n: number; o: WalletOrder } | null = null;
  for (const v of count.values()) if (!best || v.n > best.n) best = v;
  return best ? { service_id: best.o.service_id, title: best.o.service_title, price_cents: best.o.price_cents } : null;
}

/** Valor de pedidos ainda em andamento (já debitado, aguardando entrega). */
export function reservedCents(orders: WalletOrder[]): number {
  return orders.filter(o => o.status === 'em_andamento' && !o.refunded).reduce((s, o) => s + o.price_cents, 0);
}

/** Chip sugerido: o menor valor que cobre o gasto dos últimos 7 dias; sem gasto, nenhum. */
export function suggestedPreset(orders: WalletOrder[], presets: number[], now = Date.now()): number | null {
  const spent = orders.filter(o => !o.refunded && now - new Date(o.created_at).getTime() <= 7 * 864e5).reduce((s, o) => s + o.price_cents, 0);
  if (spent <= 0) return null;
  const sorted = [...presets].sort((a, b) => a - b);
  return sorted.find(p => p >= spent) ?? sorted[sorted.length - 1] ?? null;
}

export type TimelineKind = 'recarga' | 'compra' | 'estorno' | 'pendente';
export type TimelineItem = { id: string; kind: TimelineKind; amount_cents: number; label: string; at: string; order_id?: string | null; expires_at?: string | null };

/** Une movimentações e recargas pendentes numa linha do tempo, da mais nova para a mais antiga. */
export function buildTimeline(
  transactions: { id: string; kind: string; amount_cents: number; description: string; created_at: string; order_id: string | null }[],
  pending: { id: string; amount_cents: number; label: string; created_at: string; expires_at?: string | null }[],
): TimelineItem[] {
  const items: TimelineItem[] = transactions.map(t => ({
    id: t.id, amount_cents: t.amount_cents, label: t.description, at: t.created_at, order_id: t.order_id,
    kind: t.amount_cents < 0 ? 'compra' : t.order_id || /estorn|refund/i.test(t.kind) ? 'estorno' : 'recarga',
  }));
  for (const p of pending) items.push({ id: p.id, kind: 'pendente', amount_cents: p.amount_cents, label: p.label, at: p.created_at, expires_at: p.expires_at ?? null });
  return items.sort((a, b) => b.at.localeCompare(a.at));
}
