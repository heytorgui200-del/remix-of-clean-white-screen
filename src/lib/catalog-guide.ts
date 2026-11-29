import { guideProfiles, glossary, type GuideProfile, type GlossaryTerm } from './catalog-guide.data';
export { guideProfiles, glossary };

// Problemas em linguagem simples (Modo Descomplicado). Chaves vêm da classificação da planilha.
export const problems = [
  { key: 'conta-google', label: 'Pede Conta Google após formatar', hint: 'FRP — Android' },
  { key: 'icloud', label: 'Travado no iCloud / Buscar / tela Hello', hint: 'Apple' },
  { key: 'mdm', label: 'Bloqueio de empresa, carnê ou Knox', hint: 'MDM / KG / financeiro' },
  { key: 'operadora', label: 'Não aceita chip de outra operadora', hint: 'Rede / SIM Lock' },
  { key: 'conta-mi', label: 'Pede Conta Mi (Xiaomi)', hint: 'Mi Account' },
  { key: 'consulta', label: 'Quero consultar IMEI ou status', hint: 'Blacklist, FMI, operadora' },
  { key: 'software', label: 'Sistema travado, firmware ou IMEI', hint: 'Reparo de software' },
  { key: 'aluguel', label: 'Alugar uma ferramenta por horas', hint: 'Acesso remoto' },
  { key: 'creditos', label: 'Créditos ou licença de ferramenta', hint: 'Ativação na sua conta' },
  { key: 'digitais', label: 'Assinaturas, recargas e redes sociais', hint: 'Serviços digitais' },
  { key: 'outros', label: 'Outros serviços', hint: 'Nome técnico — confira antes' },
] as const;

export const assistantBrands = ['Apple', 'Samsung', 'Xiaomi', 'Motorola', 'Oppo', 'Huawei', 'LG', 'Tecno', 'Google Pixel', 'ZTE'] as const;

export type Guided = { guide?: number | null; gbrand?: string; glow?: boolean };
export function profileOf(s: Guided): GuideProfile | null { return s.guide == null ? null : guideProfiles[s.guide] ?? null; }
export function problemOf(s: Guided) { return profileOf(s)?.problem ?? 'outros'; }
export function matchesBrand(s: Guided & { brand: string }, brand: string) {
  const b = brand.toLowerCase();
  return (s.gbrand ?? '').toLowerCase().includes(b) || s.brand.toLowerCase().includes(b);
}

// Palavras do dia a dia que levam ao problema certo na busca.
const synonyms: [RegExp, string][] = [
  [/\b(google|frp|conta google)\b/i, 'conta-google'], [/\b(icloud|fmi|hello|buscar|ativa[cç][aã]o apple)\b/i, 'icloud'],
  [/\b(mdm|knox|kg|carn[eê]|financ|empresa)\b/i, 'mdm'], [/\b(chip|operadora|sim ?lock|rede|nck)\b/i, 'operadora'],
  [/\b(mi account|conta mi|xiaomi conta)\b/i, 'conta-mi'], [/\b(consulta|blacklist|imei check|status)\b/i, 'consulta'],
  [/\b(alug|rent)\w*/i, 'aluguel'], [/\b(cr[eé]dito|licen[cç]a|ativar ferramenta)\w*/i, 'creditos'],
  [/\b(tiktok|instagram|seguidor|curtida|youtube|netflix|gift|recarga)\w*/i, 'digitais'], [/\b(firmware|rom|flash|edl|root|dump)\b/i, 'software'],
];
export function problemFromQuery(q: string) { return synonyms.find(([re]) => re.test(q))?.[1] ?? null; }
export function glossaryFor(q: string): GlossaryTerm | null {
  const t = q.trim().toLowerCase(); if (t.length < 2) return null;
  return glossary.find(g => g.term.toLowerCase().split(/[\s/]+/).includes(t) || g.term.toLowerCase() === t || g.term.toLowerCase().startsWith(t + ' ')) ?? null;
}
