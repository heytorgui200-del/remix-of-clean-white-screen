import { problemFromQuery, problemOf } from './catalog-guide';
import { z } from 'zod';
import type { Tables } from '@/integrations/supabase/types';

export type Service = Tables<'services'> & { guide?: number | null; gbrand?: string; glow?: boolean };
export type Order = Tables<'orders'>;
export type StoreSettings = Tables<'store_settings'>;
// Empty remixes can omit the singleton row; never enable real payments by default.
export function catalogSettings(settings: StoreSettings | null): StoreSettings {
  return settings ?? {
    id: 1, pix_key: 'CHAVE-PIX-TESTE', pix_recipient: 'QuebrouFRP (teste)',
    whatsapp: '', telegram: '', demo_mode: true, usd_rate: 6,
    default_margin_pct: 30, last_sync_at: null, rounding: 'none', topup_bonus: [{ min_cents: 10000, pct: 3 }, { min_cents: 20000, pct: 5 }],
  };
}
export type Wallet = Tables<'wallets'>;
export type WalletTopup = Tables<'wallet_topups'>;
export type WalletTransaction = Tables<'wallet_transactions'>;
export const categories = ['Todos', 'FRP', 'Desbloqueio', 'Aluguel', 'Licenças', 'Consultas'] as const;
export const serviceCategories = ['FRP', 'Desbloqueio', 'Aluguel', 'Licenças', 'Consultas'] as const;
export const orderStatuses = ['aguardando_pagamento', 'em_analise', 'em_andamento', 'concluido', 'cancelado'] as const;
export const statusLabels: Record<string, string> = {
  aguardando_pagamento: 'Aguardando pagamento', em_analise: 'Comprovante em análise',
  em_andamento: 'Em andamento', concluido: 'Concluído', cancelado: 'Cancelado',
};
export const topupStatusLabels: Record<string, string> = {
  aguardando_pagamento: 'Aguardando PIX', em_analise: 'Comprovante em análise',
  aprovado: 'Crédito liberado', rejeitado: 'Recusada',
};
export const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
export type { ProviderField } from './gsm-mapping';
export const orderSchema = z.object({
  serviceId: z.string().uuid(),
  fields: z.record(z.string().max(80), z.string().trim().max(300)).default({}),
  notes: z.string().trim().max(1500), authorized: z.literal(true, { error: 'Confirme a autorização do proprietário.' }),
  paymentMethod: z.enum(['pix', 'carteira']).default('pix'),
});
/** Campos que o cliente preenche: os da API vencem; sem eles, aluguel não pede nada, créditos pedem a conta, o resto pede IMEI/série. */
export function serviceFields(service: Pick<Service, 'required_fields'> & { category?: string }): import('./gsm-mapping').ProviderField[] {
  const list = Array.isArray(service.required_fields) ? (service.required_fields as unknown as import('./gsm-mapping').ProviderField[]) : [];
  const rental = service.category === 'Aluguel de ferramentas';
  // No aluguel o acesso aparece na tela do pedido: o pedido de contato inferido não é necessário.
  const real = rental ? list.filter(f => !/receber o acesso|whatsapp|e-mail ou|contato/i.test(f.label)) : list;
  if (real.length || rental) return real;
  if (service.category === 'Créditos de ferramentas') return [{ key: 'IMEI', label: 'Usuário ou e-mail da sua conta na ferramenta', required: true }];
  return [{ key: 'IMEI', label: 'IMEI ou número de série', required: true }];
}
export const topupSchema = z.object({
  amountCents: z.number().int().min(500, 'Valor mínimo de R$ 5,00.').max(1000000, 'Valor máximo de R$ 10.000,00.'),
});
export const serviceSchema = z.object({
  id: z.string().uuid().optional(), title: z.string().trim().min(3).max(120), description: z.string().trim().max(1500),
  category: z.string().trim().min(2).max(60), brand: z.string().trim().min(1).max(60),
  price_cents: z.number().int().min(100).max(10000000), delivery_time: z.string().trim().min(1).max(80),
  active: z.boolean(), featured: z.boolean(), provider_service_id: z.string().trim().max(100).nullable(),
  margin_pct: z.number().min(-50).max(1000).nullable().default(null),
});
export const settingsSchema = z.object({
  pix_key: z.string().trim().min(3).max(200), pix_recipient: z.string().trim().min(3).max(150),
  whatsapp: z.string().regex(/^\d{0,15}$/), telegram: z.string().regex(/^@?[a-zA-Z0-9_]{0,50}$/), demo_mode: z.boolean(),
  usd_rate: z.number().min(0.5).max(50), default_margin_pct: z.number().min(0).max(1000),
  rounding: z.enum(['none', '90', 'inteiro']).default('none'),
});
export function filterServices(services: Service[], category: string, query: string, brand = '') {
  const term = query.trim().toLocaleLowerCase('pt-BR');
  const brandNorm = brand.trim().toLocaleLowerCase('pt-BR');
  const queryProblem = term ? problemFromQuery(term) : null;
  return services.filter(s =>
    (category === 'Todos' || s.category === category) &&
    (!brandNorm || (s.subcategory || s.brand).toLocaleLowerCase('pt-BR') === brandNorm) &&
    (`${s.title} ${s.original_title ?? ''} ${s.brand} ${s.gbrand ?? ''} ${s.category} ${s.subcategory} ${s.description}`.toLocaleLowerCase('pt-BR').includes(term) || (!!queryProblem && problemOf(s) === queryProblem)),
  );
}
/** Prioridade da loja: aluguel, FRP, MDM, PayJoy, demais IMEI, resto. */
export function servicePriority(s: { category?: string; title?: string; original_title?: string | null }): number {
  const t = `${s.title ?? ''} ${s.original_title ?? ''}`.toLowerCase();
  if (s.category === 'Aluguel de ferramentas') return 0;
  if (/\bfrp\b|google account|conta google/.test(t)) return 1;
  if (/payjoy|pay joy/.test(t)) return 3;
  if (/\bmdm\b/.test(t)) return 2;
  if (s.category === 'Serviços IMEI') return 4;
  return 5;
}
/** Ordena por prioridade e, dentro de cada grupo, do mais barato para o mais caro. */
export function cheapestFirst<T extends Pick<Service, 'price_cents'> & { category?: string; title?: string; original_title?: string | null }>(services: T[]): T[] {
  return [...services].sort((a, b) => servicePriority(a) - servicePriority(b) || a.price_cents - b.price_cents);
}
/** Filtros inteligentes da loja: preço máximo e ordenação (padrão = prioridade + mais barato). */
export function smartFilter<T extends Pick<Service, 'price_cents'> & { category?: string; title?: string; original_title?: string | null }>(list: T[], opts: { maxCents?: number; ordem?: string }): T[] {
  const base = opts.maxCents ? list.filter(s => s.price_cents <= opts.maxCents!) : list;
  if (opts.ordem === 'caro') return [...base].sort((a, b) => b.price_cents - a.price_cents);
  if (opts.ordem === 'preco') return [...base].sort((a, b) => a.price_cents - b.price_cents);
  return cheapestFirst(base);
}
export function canSubmitReceipt(order: Pick<Order, 'status'>) { return order.status === 'aguardando_pagamento'; }
export function canSubmitTopupReceipt(topup: Pick<WalletTopup, 'status'>) { return topup.status === 'aguardando_pagamento'; }
export function canPayWithWallet(balanceCents: number, priceCents: number) { return balanceCents >= priceCents && priceCents > 0; }
export function serviceMonogram(title: string, brand: string) {
  const source = (brand && brand !== 'Multimarcas' ? brand : title).replace(/[^a-zA-Z0-9\s]/g, ' ').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
  return source.slice(0, 3).toUpperCase() || 'GSM';
}
export function whatsappUrl(number: string, message: string) { return /^\d{10,15}$/.test(number) ? `https://wa.me/${number}?text=${encodeURIComponent(message.slice(0, 2000))}` : null; }
export function telegramUrl(username: string) { const clean = username.replace(/^@/, ''); return /^[a-zA-Z0-9_]{5,32}$/.test(clean) ? `https://t.me/${clean}` : null; }
export function pageHead(title: string, description: string) {
  return { meta: [{ title: `${title} | QuebrouFRP` }, { name: 'description', content: description }, { property: 'og:title', content: `${title} | QuebrouFRP` }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] };
}
