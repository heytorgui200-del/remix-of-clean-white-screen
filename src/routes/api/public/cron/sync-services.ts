import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

export const Route = createFileRoute('/api/public/cron/sync-services')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authFailure = await authenticateCronRequest(request);
        if (authFailure) return authFailure;
        const { runSync, translateBatch } = await import('@/lib/catalog-sync.server');
        try {
          const result = await runSync('cron', 'gsm_global');
          let second: unknown = null;
          try { second = await runSync('cron', 'provider_2'); } catch (e) { console.error('Cron sync provider_2 failed', e); second = { error: e instanceof Error ? e.message : 'erro' }; }
          // Tradução em lote limitado; o restante continua na próxima execução ou pelo painel.
          let translated = 0;
          for (let i = 0; i < 3; i++) { const t = await translateBatch(60, result.runId); translated += t.translated; if (!t.remaining) break; }
          return Response.json({ ok: true, ...result, provider2: second, translated });
        } catch (e) {
          console.error('Cron sync failed', e);
          return Response.json({ ok: false, error: e instanceof Error ? e.message : 'erro' }, { status: 500 });
        }
      },
    },
  },
});
