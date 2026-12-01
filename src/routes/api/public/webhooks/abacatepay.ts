import { createFileRoute } from '@tanstack/react-router';

// Aviso de pagamento da AbacatePay. Só credita depois de conferir o secret, a assinatura e o status na própria AbacatePay.
export const Route = createFileRoute('/api/public/webhooks/abacatepay')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { webhookSecretOk, webhookSignatureOk, settlePixCharge } = await import('@/lib/abacatepay.server');
        const url = new URL(request.url);
        const secret = request.headers.get('x-webhook-secret') ?? url.searchParams.get('webhookSecret') ?? '';
        if (!webhookSecretOk(secret)) return new Response('Unauthorized', { status: 401 });
        const raw = await request.text();
        if (!webhookSignatureOk(raw, request.headers.get('x-webhook-signature') ?? '')) return new Response('Invalid signature', { status: 401 });
        let event: { data?: Record<string, unknown> } | null = null;
        try { event = JSON.parse(raw); } catch { return new Response('Bad request', { status: 400 }); }
        const d = (event?.data ?? {}) as Record<string, { id?: unknown } | unknown>;
        const ids = [(d['pixQrCode'] as { id?: unknown })?.id, (d['billing'] as { id?: unknown })?.id, (d['transparent'] as { id?: unknown })?.id, d['id']]
          .filter((v): v is string => typeof v === 'string' && /^[\w-]{4,80}$/.test(v));
        for (const id of ids) {
          try { if (await settlePixCharge(id)) break; } catch (e) { console.error('abacatepay webhook', id, e instanceof Error ? e.message : e); return new Response('retry', { status: 500 }); }
        }
        return new Response('ok');
      },
    },
  },
});
