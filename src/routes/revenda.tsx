import { createFileRoute, redirect } from '@tanstack/react-router';
export const Route = createFileRoute('/revenda')({ beforeLoad: () => { throw redirect({ to: '/', replace: true }); } });
