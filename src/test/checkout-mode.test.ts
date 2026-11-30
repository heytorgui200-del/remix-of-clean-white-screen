import { describe, it, expect } from 'vitest';
import { checkoutMode, isValidImei, rentalHours } from '@/lib/checkout-mode';

describe('checkout station', () => {
  it('rental tools go to the rental station', () => expect(checkoutMode({ category: 'Aluguel de ferramentas', title: 'UnlockTool 6 horas' })).toBe('aluguel'));
  it('UltraViewer services go to the remote station', () => expect(checkoutMode({ category: 'Serviços IMEI', title: 'FRP Samsung via UltraViewer' })).toBe('remoto'));
  it('other services use the IMEI station', () => expect(checkoutMode({ category: 'Serviços IMEI', title: 'Consulta Blacklist' })).toBe('imei'));
  it('reads rental hours', () => expect(rentalHours('UnlockTool 6h')).toBe(6));
  it('accepts a valid IMEI', () => expect(isValidImei('490154203237518')).toBe(true));
  it('rejects a mistyped IMEI', () => expect(isValidImei('490154203237519')).toBe(false));
});
