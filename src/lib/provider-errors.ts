/** Only documented, explicit non-acceptance permits automatic refunds. */
export class ProviderRejectedError extends Error {
  constructor() { super('O fornecedor recusou o pedido antes do processamento.'); }
}

export function providerError(message: string): Error {
  return /insufficient (balance|credit|funds)|not enough (credit|balance)|invalid imei|service (is )?(disabled|inactive|not available)/i.test(message)
    ? new ProviderRejectedError()
    : new Error('Não foi possível confirmar a resposta do fornecedor.');
}