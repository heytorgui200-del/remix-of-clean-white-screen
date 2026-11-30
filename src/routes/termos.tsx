import { createFileRoute } from '@tanstack/react-router';
import { pageHead } from '@/lib/store';
import { TermsPage } from '@/components/store/legal';
export const Route = createFileRoute('/termos')({ head: () => pageHead('Termos de Uso', 'Termos de uso da QuebrouFRP, plataforma de intermediação e revenda de serviços GSM para técnicos.'), component: TermsPage });
