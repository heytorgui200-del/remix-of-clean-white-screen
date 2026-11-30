import { createFileRoute } from '@tanstack/react-router';
import { pageHead } from '@/lib/store';
import { PrivacyPage } from '@/components/store/legal';
export const Route = createFileRoute('/privacidade')({ head: () => pageHead('Política de Privacidade', 'Como a QuebrouFRP trata seus dados pessoais conforme a LGPD.'), component: PrivacyPage });
