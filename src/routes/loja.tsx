import { createFileRoute, redirect } from '@tanstack/react-router';

type ShopSearch = { category?: string; service?: string };

export const Route = createFileRoute('/loja')({
  validateSearch: (input: Record<string, unknown>): ShopSearch => ({
    ...(typeof input['category'] === 'string' ? { category: input['category'] } : {}),
    ...(typeof input['service'] === 'string' ? { service: input['service'] } : {}),
  }),
  beforeLoad: ({ search }) => {
    throw redirect({ to: '/', search, replace: true });
  },
});
