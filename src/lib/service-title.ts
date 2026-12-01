// Título limpo só para exibição; o nome original continua salvo e aparece nos detalhes.
import { rentalHours } from './checkout-mode';

const EMOJI = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/gu;

export function cleanTitle(raw: string): string {
  return raw
    .replace(EMOJI, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\((?:new|hot|best|fast|instant|cheap|promo|sale)[^)]*\)/gi, ' ')
    .replace(/\b(?:NEW|HOT|BEST PRICE)\b!*/g, ' ')
    .replace(/[★☆✓✔✅•|]+/g, ' ')
    .replace(/\s*[-–—:]\s*$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** "Aluguel UnlockTool · 6 horas" para aluguéis; o restante só é limpo. */
export function displayTitle(s: { title: string; category?: string | null; subcategory?: string | null }): string {
  const clean = cleanTitle(s.title) || s.title;
  if (s.category !== 'Aluguel de ferramentas') return clean;
  const hours = rentalHours(clean);
  const sub = s.subcategory && !/^outr/i.test(s.subcategory) ? s.subcategory : '';
  const tool = (sub || clean.replace(/^aluguel( d[aoe])?\s*/i, '').replace(/\s*(por|-|·)?\s*\d+\s*(h|hr|hrs|hora|horas|hours?)\b.*$/i, '')).trim();
  const t = (tool.split('(')[0] ?? '').replace(/[\s\-–·]*\b(rent|rental|aluguel)\b[\s\-–·]*$/i, '').replace(/[\s\-–·]+$/, '').trim();
  if (!t || !hours) return clean;
  return `Aluguel ${t} · ${hours} ${hours === 1 ? 'hora' : 'horas'}`;
}
