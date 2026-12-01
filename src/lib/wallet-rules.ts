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
