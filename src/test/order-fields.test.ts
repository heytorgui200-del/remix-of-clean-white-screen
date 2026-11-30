import { describe, expect, it } from 'vitest';
import { inferFields } from '@/lib/gsm-mapping';

describe('campos pedidos na compra', () => {
  it('aluguel de ferramenta não pede IMEI', () => {
    const f = inferFields('UnlockTool Access Rent For 6 Hours', 'UnlockTool Rent', 'IMEI');
    expect(f).toHaveLength(1); expect(f[0]?.label).not.toMatch(/IMEI/); expect(f[0]?.pattern).toBeUndefined();
  });
  it('créditos pedem a conta da ferramenta', () => {
    expect(inferFields('Alien Tool 3 Months Activation', '', 'IMEI')[0]?.label).toMatch(/conta na ferramenta/);
  });
  it('ECID pede ECID', () => { expect(inferFields('iPhone ECID Bypass', '', 'IMEI')[0]?.label).toBe('ECID do aparelho'); });
  it('serviço de aparelho pede IMEI de 15 dígitos', () => {
    expect(inferFields('Samsung FRP Remove', 'Samsung', 'IMEI')[0]?.pattern).toBe('^\\d{15}$');
  });
});

import { serviceFields, smartFilter } from '@/lib/store';
describe('campos na janela de compra', () => {
  it('aluguel sem campos da API não pede nada', () => {
    expect(serviceFields({ required_fields: [], category: 'Aluguel de ferramentas' })).toEqual([]);
    expect(serviceFields({ required_fields: [{ key: 'IMEI', label: 'Seu e-mail ou WhatsApp para receber o acesso', required: true }], category: 'Aluguel de ferramentas' })).toEqual([]);
  });
  it('créditos pedem só a conta', () => { expect(serviceFields({ required_fields: [], category: 'Créditos de ferramentas' })[0]?.label).toMatch(/conta/); });
  it('campos da API têm prioridade', () => { expect(serviceFields({ required_fields: [{ key: 'USER', label: 'Username', required: true }], category: 'Aluguel de ferramentas' })[0]?.key).toBe('USER'); });
});
describe('filtro inteligente', () => {
  const list = [{ price_cents: 9000 }, { price_cents: 1000 }, { price_cents: 4000 }];
  it('até R$ 50 corta os mais caros', () => { expect(smartFilter(list, { maxCents: 5000 }).map(s => s.price_cents)).toEqual([1000, 4000]); });
  it('mais caros primeiro', () => { expect(smartFilter(list, { ordem: 'caro' })[0]?.price_cents).toBe(9000); });
});
