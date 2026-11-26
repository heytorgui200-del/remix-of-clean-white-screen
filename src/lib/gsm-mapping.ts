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

/** Categoria da loja por palavras-chave (ordem importa). Sem correspondência → "nao-categorizado". */
const categoryRules: Array<[string, RegExp]> = [
  ['aluguel', /\b(rent|rental|aluguel|alquiler|renta)\b|\b(access|acesso)\b.*\b\d+\s*(h|hr|hrs|hours?|horas?)\b/],
  ['icloud', /icloud|ecid|\bfmi\b|find my|activation lock|hello screen|iremoval|passcode/],
  ['xiaomi', /mi account|cuenta mi|xiaomi|redmi|poco|\bmi cloud/],
  ['samsung-kg', /\bkg\b|knox|kg lock|kg remove|samsung kg/],
  ['mdm', /\bmdm\b|payjoy|paylock|it admin|it-admin|kiosk|tecno lock|lock (app|finance)/],
  ['frp', /\bfrp\b|google lock|google account|cuenta google/],
  ['consulta', /check|info|consulta|blacklist|\bgsx\b|verify|warranty|imei status|carrier lookup/],
  ['carrier', /network|carrier|operadora|sim lock|simlock|t-mobile|at&t|verizon|sprint|vodafone|unlock code|nck/],
  ['creditos', /credit|credits|activation|activate|license|licen|renew|subscription|\btool\b|dongle|box|account/],
];
export function categorySlug(title: string, group = '') {
  const t = `${title} ${group}`.toLowerCase();
  return categoryRules.find(([, re]) => re.test(t))?.[0] ?? 'nao-categorizado';
}

/** Mesmo cálculo do banco: manual > margem do serviço > categoria > global, com arredondamento. */
export function roundCents(cents: number, mode: string) {
  if (mode === '90') return Math.max(90, Math.ceil(cents / 100) * 100 - 10);
  if (mode === 'inteiro') return Math.ceil(cents / 100) * 100;
  return cents;
}
export function effectivePriceCents(o: { cost: number; manual: number | null; serviceMargin: number | null; categoryMargin: number | null; rate: number; defaultMargin: number; rounding: string }) {
  if (o.manual !== null) return o.manual;
  return roundCents(priceCents(o.cost, o.rate, o.serviceMargin ?? o.categoryMargin ?? o.defaultMargin), o.rounding);
}
