import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function CopyValue({ value, label = 'Copiar resultado' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true); setError('');
      setTimeout(() => setCopied(false), 2000);
    } catch { setError('Não foi possível copiar. Selecione o texto para copiar manualmente.'); }
  }
  return <div className="copy-action"><Button variant="outline" size="sm" onClick={() => void copy()}>{copied ? <Check /> : <Copy />}{copied ? 'Copiado' : label}</Button><span role="status" className={error ? 'form-error' : 'text-green'}>{error || (copied ? 'Copiado com sucesso.' : '')}</span></div>;
}