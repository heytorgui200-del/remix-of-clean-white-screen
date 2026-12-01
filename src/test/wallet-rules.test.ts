import { describe, expect, it } from 'vitest';
import { missingTopupCents, parseBonusTiers, rentalsFor, topupBonusCents } from '@/lib/wallet-rules';

const tiers = parseBonusTiers([{ min_cents: 10000, pct: 3 }, { min_cents: 20000, pct: 5 }]);

describe('bônus de recarga', () => {
  it('R$ 50 não ganha bônus', () => expect(topupBonusCents(5000, tiers)).toBe(0));
  it('R$ 100 ganha 3% (R$ 3,00)', () => expect(topupBonusCents(10000, tiers)).toBe(300));
  it('R$ 200 ganha 5% (R$ 10,00), a maior faixa atingida', () => expect(topupBonusCents(20000, tiers)).toBe(1000));
  it('ignora faixas inválidas', () => expect(parseBonusTiers([{ min_cents: -1, pct: 3 }, { min_cents: 100, pct: 90 }, 'x'])).toEqual([]));
});

describe('saldo em aluguéis', () => {
  it('conta quantos aluguéis do mais barato cabem', () => expect(rentalsFor(5000, 203)).toBe(24));
  it('sem aluguel disponível mostra zero', () => expect(rentalsFor(5000, 0)).toBe(0));
});

describe('recarga dentro da compra', () => {
  it('cobra só o que falta', () => expect(missingTopupCents(2000, 500)).toBe(1500));
  it('respeita o mínimo de R$ 5,00', () => expect(missingTopupCents(203, 100)).toBe(500));
});
