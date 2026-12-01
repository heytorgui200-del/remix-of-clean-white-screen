import { describe, expect, it } from 'vitest';
import { cleanTitle, displayTitle } from '@/lib/service-title';
describe('títulos limpos', () => {
  it('remove emojis e colchetes', () => { expect(cleanTitle('🔥 [NEW] Samsung FRP ✅')).toBe('Samsung FRP'); });
  it('padroniza aluguel', () => { expect(displayTitle({ title: 'Aluguel do Unlock Tool por 6 horas', category: 'Aluguel de ferramentas', subcategory: 'UnlockTool' })).toBe('Aluguel UnlockTool · 6 horas'); });
  it('mantém título sem horas', () => { expect(displayTitle({ title: 'Créditos Chimera', category: 'Créditos de ferramentas' })).toBe('Créditos Chimera'); });
});
describe('aluguel com sobras', () => {
  it('corta parênteses e "Rent"', () => { expect(displayTitle({ title: 'Aluguel Kg Killer Tool - Rent (4 hours)', category: 'Aluguel de ferramentas', subcategory: 'Outras ferramentas' })).toBe('Aluguel Kg Killer Tool · 4 horas'); });
});
