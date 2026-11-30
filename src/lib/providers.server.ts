// Escolhe o driver certo pelo fornecedor do serviço/pedido.
import type { ProviderId } from './providers';

export async function driverFor(provider: string | null | undefined) {
  const p: ProviderId = provider === 'provider_2' ? 'provider_2' : 'gsm_global';
  return p === 'provider_2' ? import('./provider2.server') : import('./gsm-provider.server');
}
