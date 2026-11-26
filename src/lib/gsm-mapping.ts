// Regras puras (sem rede) para organizar o catálogo da GSMServices. Testadas em src/test.
export type ProviderField = { key: string; label: string; required: boolean; pattern?: string };

const brands = ['Samsung', 'Xiaomi', 'Motorola', 'Honor', 'Huawei', 'Apple', 'iPhone', 'Realme', 'Oppo', 'Vivo', 'LG', 'Nokia', 'Infinix', 'Tecno', 'ZTE', 'Alcatel', 'OnePlus', 'Google', 'Lenovo', 'Asus', 'Itel', 'Ulefone', 'Nothing'];
export function detectBrand(title: string, group: string) {
  const text = `${title} ${group}`.toLowerCase();
  const found = brands.find(b => new RegExp(`\\b${b.toLowerCase()}\\b`).test(text));
  if (found === 'iPhone') return 'Apple';
  return found ?? 'Multimarcas';
}

export function categorizeService(title: string, group: string, type: string) {
  const t = `${title} ${group}`.toLowerCase();
  if (/\b(rent|rental|aluguel|alquiler|renta)\b|\d+\s*(h|hr|hrs|hours?|horas?)\b/.test(t)) return 'Aluguel';
  if (/frp|google account|cuenta google/.test(t)) return 'FRP';
  if (type === 'IMEI' && /check|info|consulta|blacklist|gsx|status|verify/.test(t)) return 'Consultas';
  if (/unlock|desbloq|mdm|icloud|mi account|cuenta mi|remove|bypass|network|sim lock|kg|carrier|justificado|lista blanca/.test(t)) return 'Desbloqueio';
  return 'Licenças';
}

/** Preço final em centavos: custo US$ × cotação × (1 + margem%), mínimo R$ 1,00. Espelha calc_price_cents no banco. */
export function priceCents(costUsd: number, usdRate: number, marginPct: number) {
  return Math.min(10_000_000, Math.max(100, Math.round(costUsd * usdRate * (1 + marginPct / 100) * 100)));
}
