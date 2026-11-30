// Fornecedores conhecidos. Seguro para o navegador (sem credenciais).
export const providers = ['gsm_global', 'provider_2'] as const;
export type ProviderId = (typeof providers)[number];
export const providerLabels: Record<string, string> = { gsm_global: 'GSM Global', provider_2: 'Nova API' };
export function isProvider(v: unknown): v is ProviderId { return typeof v === 'string' && (providers as readonly string[]).includes(v); }
