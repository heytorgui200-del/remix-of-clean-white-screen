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
  ['carrier', /network|carrier|operadora|\b(tim|claro|telcel|movistar|entel|personal)\b|sim lock|simlock|t-mobile|at&t|verizon|sprint|vodafone|unlock code|nck/],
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

// ---- Taxonomia: 3 categorias, subcategoria por ferramenta/marca, tipo e região como filtros ----
export const serviceTypes: Record<string, string> = {
  frp: 'FRP', mdm: 'MDM', icloud: 'iCloud / ECID', xiaomi: 'Conta Mi', 'samsung-kg': 'Samsung KG', carrier: 'Operadora', consulta: 'Consulta IMEI', outros: 'Outros',
};
export const regions = ['Brasil', 'América Latina', 'EUA', 'Canadá', 'Europa', 'Ásia', 'Global'] as const;

const tools = ['Octoplus', 'Pandora', 'Chimera', 'UnlockTool', 'Unlock Tool', 'TSM', 'Alien', 'Moto M', 'FRP Boss', 'Fire', 'KRDT', 'Tojo', 'Apizu', 'Nice Unlocker', 'Sigma', 'EFT', 'HSPro', 'Scorpion', 'CellTool', 'Z3X', 'Griffin', 'DFT', 'Hydra', 'Cheetah', 'Borneo', 'Infinity', 'Miracle', 'NCK', 'UMT', 'Avengers', 'Halabtech', 'SamFw', 'Mobiledit', 'UK-Tools', 'GSM Theme', 'GSMPay', 'E-GSM', 'AnonySHU', 'Medusa', 'Easy JTAG', 'Xiaomi Tool', 'MDM Fix', 'Android Multi Tool', 'TFM', 'Global Unlocker', 'iRemoval', 'Checkm8', 'LPRO', 'Unlock Pro', 'SamKey', 'Phoenix', 'Dragon', 'ATF', 'Vivo Tool', 'Oppo Tool', 'Realme Tool'];
export function detectTool(title: string, group = '') {
  const t = `${title} ${group}`.toLowerCase().replace(/[^a-z0-9 -]/g, ' ');
  const found = tools.find(name => new RegExp(`\\b${name.toLowerCase()}\\b`).test(t));
  if (found) return found === 'Unlock Tool' ? 'UnlockTool' : found;
  const g = group.replace(/\b(rent|rental|credits?|activation|access|tool)\b/gi, '').trim();
  return g.length >= 3 && !/service|api|renta|tools|digital|server|login|\[|\{/i.test(g) ? g.slice(0, 40) : 'Outras ferramentas';
}

/** Categoria principal (slug): aluguel, créditos/ativação de ferramenta ou serviço por IMEI. */
export function mainCategorySlug(title: string, group: string, type: string) {
  const t = `${title} ${group}`.toLowerCase();
  if (/\b(rent|rental|aluguel|alquiler|renta)\b|\b(access|acesso)\b.*\b\d+\s*(h|hr|hrs|hours?|horas?)\b/.test(t)) return 'aluguel-ferramentas';
  if (type === 'SERVER' || /\b(credits?|activation|activate|license|licen[cs]a|renew|subscription|dongle)\b/.test(t)) return 'creditos-ferramentas';
  return 'servicos-imei';
}
export function serviceType(title: string, group = '') {
  const slug = categorySlug(title, group);
  return slug in serviceTypes ? slug : 'outros';
}
export function detectRegion(title: string, group = '') {
  const t = ` ${title} ${group} `.toLowerCase();
  if (/brasil|brazil|\bbr\b|claro br|vivo br|tim br|\boi\b/.test(t)) return 'Brasil';
  if (/mexico|méxico|telcel|latam|latin|argentina|colombia|peru|chile|ecuador|movistar|bolivia|uruguay|paraguay/.test(t)) return 'América Latina';
  if (/canada|bell|rogers|telus|fido/.test(t)) return 'Canadá';
  if (/\busa\b|\bus\b|t-mobile|at&t|\batt\b|verizon|sprint|cricket|metro ?pcs|tracfone|boost/.test(t)) return 'EUA';
  if (/\buk\b|europe|vodafone|\bee\b|\bo2\b|france|spain|germany|italy|orange|three/.test(t)) return 'Europa';
  if (/china|japan|korea|india|asia|vietnam|thailand|philippines/.test(t)) return 'Ásia';
  return 'Global';
}

/**
 * O fornecedor não informa quais dados cada serviço pede, então deduzimos pelo nome:
 * aluguel não pede nada (o acesso volta na tela do pedido), créditos/ativação pedem a conta da ferramenta,
 * e só serviços de aparelho pedem IMEI / série / ECID. Tudo vai no parâmetro IMEI do placeimeiorder.
 */
export function inferFields(title: string, group = '', type = 'IMEI'): ProviderField[] {
  const t = `${title} ${group}`.toLowerCase();
  const main = mainCategorySlug(title, group, type);
  // Aluguel via API: o acesso volta direto na tela do pedido; só a recarga da própria conta pede o usuário.
  if (main === 'aluguel-ferramentas')
    return /\b(your|seu|sua) (own )?(account|user|email|conta|usu[aá]rio)\b|\b(recharge|recarga|renew|top ?up)\b/.test(t)
      ? [{ key: 'IMEI', label: 'Usuário ou e-mail da sua conta na ferramenta', required: true }] : [];
  if (main === 'creditos-ferramentas') return [{ key: 'IMEI', label: 'Usuário ou e-mail da sua conta na ferramenta', required: true }];
  if (/\becid\b/.test(t)) return [{ key: 'IMEI', label: 'ECID do aparelho', required: true }];
  if (/\b(serial|sn|s\/n)\b/.test(t)) return [{ key: 'IMEI', label: 'IMEI ou número de série', required: true }];
  return [{ key: 'IMEI', label: 'IMEI (15 dígitos — disque *#06#)', required: true, pattern: '^\\d{15}$' }];
}
