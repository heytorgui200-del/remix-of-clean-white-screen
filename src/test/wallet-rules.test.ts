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

import { favoriteService, reservedCents, suggestedPreset, buildTimeline, type WalletOrder } from '@/lib/wallet-rules';
const o = (p: Partial<WalletOrder>): WalletOrder => ({ id: 'x', service_id: 'a', service_title: 'A', status: 'concluido', price_cents: 203, created_at: new Date().toISOString(), provider_fields: {}, ...p });
describe('carteira nova', () => {
  it('mais comprado vence', () => { expect(favoriteService([o({ service_id: 'a' }), o({ service_id: 'b', service_title: 'B' }), o({ service_id: 'b', service_title: 'B' })])?.title).toBe('B'); });
  it('sem histórico não há favorito', () => { expect(favoriteService([])).toBeNull(); });
  it('reservado soma só pedidos em andamento', () => { expect(reservedCents([o({ status: 'em_andamento' }), o({})])).toBe(203); });
  it('sugere o menor chip que cobre 7 dias', () => { expect(suggestedPreset([o({ price_cents: 3000 })], [2000, 5000, 10000])).toBe(5000); });
  it('gasto antigo não sugere', () => { expect(suggestedPreset([o({ created_at: '2020-01-01T00:00:00Z' })], [2000])).toBeNull(); });
  it('timeline classifica estorno, compra e recarga', () => {
    const t = buildTimeline([
      { id: '1', kind: 'compra', amount_cents: -203, description: 'c', created_at: '2026-01-01', order_id: 'o' },
      { id: '2', kind: 'estorno', amount_cents: 203, description: 'e', created_at: '2026-01-02', order_id: 'o' },
      { id: '3', kind: 'recarga', amount_cents: 5000, description: 'r', created_at: '2026-01-03', order_id: null },
    ], []);
    expect(t.map(i => i.kind)).toEqual(['recarga', 'estorno', 'compra']);
  });
});
