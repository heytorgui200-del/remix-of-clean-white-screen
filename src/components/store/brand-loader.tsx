import { Smartphone } from 'lucide-react';

const letters = 'Quebrou'.split('');
const accent = 'FRP'.split('');

/** Tela de abertura com logo e nome animados enquanto o site carrega. */
export function BrandLoader() {
  return <div className="brand-loader" role="status" aria-label="Carregando QuebrouFRP">
    <span className="brand-loader-icon"><span className="brand-loader-ring" aria-hidden /><Smartphone strokeWidth={2.4} /></span>
    <span className="brand-loader-name" aria-hidden>
      {letters.map((l, i) => <span key={i} style={{ animationDelay: `${i * 60}ms` }}>{l}</span>)}
      {accent.map((l, i) => <span key={`a${i}`} className="brand-frp" style={{ animationDelay: `${(letters.length + i) * 60}ms` }}>{l}</span>)}
    </span>
    <span className="brand-loader-bar" aria-hidden><i /></span>
  </div>;
}
